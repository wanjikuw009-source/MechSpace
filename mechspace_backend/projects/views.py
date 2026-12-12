import mimetypes

from django.db.models import Q
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import MethodNotAllowed, PermissionDenied
from rest_framework.permissions import IsAuthenticated, SAFE_METHODS
from rest_framework.response import Response

from .models import (
    Calculation,
    DesignParameter,
    Project,
    ProjectCollaborator,
    ProjectFile,
    ProjectNote,
)
from .permissions import (
    IsOwnerOrSharedViewerReadOnly,
    get_owner_project_or_forbidden,
    project_queryset_for_user,
)
from .serializers import (
    CalculationSerializer,
    DesignParameterSerializer,
    ProjectCollaboratorSerializer,
    ProjectFileSerializer,
    ProjectNoteSerializer,
    ProjectSerializer,
)
from engineering_community.services import record_activity, remove_activity


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [
        IsAuthenticated,
        IsOwnerOrSharedViewerReadOnly,
    ]

    def get_queryset(self):
        return project_queryset_for_user(self.request.user)

    def perform_create(self, serializer):
        project = serializer.save(owner=self.request.user)
        if project.visibility == 'public':
            record_activity(
                self.request.user,
                'project_published',
                project=project,
            )

    def perform_update(self, serializer):
        project = serializer.save()
        if project.visibility == 'public':
            record_activity(
                self.request.user,
                'project_published',
                project=project,
            )
        else:
            remove_activity(project=project)

    @action(detail=True, methods=['get', 'post', 'delete'])
    def collaborators(self, request, pk=None):
        project = self.get_object()

        if request.method == 'GET':
            collaborators = project.collaborators.select_related(
                'user'
            ).order_by('user__username')
            serializer = ProjectCollaboratorSerializer(
                collaborators,
                many=True,
            )
            return Response(serializer.data)

        if request.method == 'POST':
            serializer = ProjectCollaboratorSerializer(
                data=request.data,
                context={'project': project},
            )
            serializer.is_valid(raise_exception=True)
            user = serializer.validated_data['username']
            already_shared = ProjectCollaborator.objects.filter(
                project=project,
                user=user,
            ).exists()
            collaborator = serializer.save()
            response_serializer = ProjectCollaboratorSerializer(
                collaborator
            )
            response_status = (
                status.HTTP_200_OK if already_shared
                else status.HTTP_201_CREATED
            )
            return Response(response_serializer.data, status=response_status)

        username = request.data.get('username')
        if not isinstance(username, str) or not username.strip():
            return Response(
                {'username': ['This field is required.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        collaborator = project.collaborators.filter(
            user__username__iexact=username.strip()
        ).first()
        if collaborator is None:
            return Response(
                {'detail': 'Collaborator not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        collaborator.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get'])
    def overview(self, request, pk=None):
        project = self.get_object()
        calculations = project.calculations.order_by('-created_at')
        parameters = project.design_parameters.order_by('-updated_at')
        files = project.files.order_by('-created_at')
        notes = project.notes.order_by('-created_at')

        if project.owner_id != request.user.pk:
            collaborator = ProjectCollaborator.objects.get(
                project=project,
                user=request.user,
            )
            if not collaborator.can_view_files:
                files = files.none()

        recent_activity = []
        for calculation in calculations[:5]:
            recent_activity.append({
                'type': 'Calculation',
                'title': calculation.name,
                'detail': calculation.calculation_type,
                'date': calculation.created_at,
            })
        for parameter in parameters[:5]:
            recent_activity.append({
                'type': 'Design parameter',
                'title': parameter.name,
                'detail': f'{parameter.value} {parameter.unit}'.strip(),
                'date': parameter.updated_at,
            })
        for project_file in files[:5]:
            recent_activity.append({
                'type': 'File',
                'title': project_file.original_name,
                'detail': 'Uploaded',
                'date': project_file.created_at,
            })
        for note in notes[:5]:
            recent_activity.append({
                'type': 'Note',
                'title': note.title,
                'detail': 'Created',
                'date': note.created_at,
            })

        recent_activity.sort(key=lambda activity: activity['date'], reverse=True)

        return Response({
            'project': ProjectSerializer(
                project,
                context=self.get_serializer_context(),
            ).data,
            'statistics': {
                'calculations': calculations.count(),
                'design_parameters': parameters.count(),
                'files': files.count(),
                'notes': notes.count(),
            },
            'recent_activity': recent_activity[:12],
        })


class ProjectResourceViewSet(viewsets.ModelViewSet):
    permission_classes = [
        IsAuthenticated,
        IsOwnerOrSharedViewerReadOnly,
    ]
    project_scoped_resource = True

    def get_queryset(self):
        queryset = self.queryset
        access_filter = (
            Q(project__owner=self.request.user)
            | Q(project__collaborators__user=self.request.user)
        )
        if (
            self.resource_model is ProjectFile
            and self.request.method in SAFE_METHODS
        ):
            access_filter = (
                Q(project__owner=self.request.user)
                | Q(
                    project__collaborators__user=self.request.user,
                    project__collaborators__can_view_files=True,
                )
            )

        queryset = queryset.filter(access_filter).select_related(
            'project'
        ).distinct()
        project_id = self.request.query_params.get('project')
        if project_id:
            queryset = queryset.filter(project_id=project_id)
        return queryset

    def perform_create(self, serializer):
        project = get_owner_project_or_forbidden(
            self.request.user,
            self.request.data.get('project'),
        )
        serializer.save(project=project)


class CalculationViewSet(ProjectResourceViewSet):
    queryset = Calculation.objects.all()
    resource_model = Calculation
    serializer_class = CalculationSerializer


class DesignParameterViewSet(ProjectResourceViewSet):
    queryset = DesignParameter.objects.all()
    resource_model = DesignParameter
    serializer_class = DesignParameterSerializer


class ProjectFileViewSet(ProjectResourceViewSet):
    queryset = ProjectFile.objects.all()
    resource_model = ProjectFile
    serializer_class = ProjectFileSerializer
    http_method_names = [
        'get',
        'post',
        'put',
        'patch',
        'delete',
        'head',
        'options',
    ]

    def update(self, request, *args, **kwargs):
        self.get_object()
        raise MethodNotAllowed(request.method)

    def _check_download_permission(self, project_file):
        if project_file.project.owner_id == self.request.user.pk:
            return

        collaborator = ProjectCollaborator.objects.filter(
            project=project_file.project,
            user=self.request.user,
        ).first()
        if collaborator is None or not collaborator.can_download_files:
            raise PermissionDenied(
                'The project owner has not enabled file downloads.'
            )

    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        project_file = self.get_object()
        self._check_download_permission(project_file)

        content_type = mimetypes.guess_type(project_file.original_name)[0]
        response = FileResponse(
            project_file.file.open('rb'),
            as_attachment=True,
            filename=project_file.original_name,
            content_type=content_type or 'application/octet-stream',
        )
        response['X-Content-Type-Options'] = 'nosniff'
        return response

    @action(detail=True, methods=['get'])
    def preview(self, request, pk=None):
        project_file = self.get_object()
        self._check_download_permission(project_file)
        content_type = mimetypes.guess_type(project_file.original_name)[0]
        if content_type not in {'application/pdf', 'image/png', 'image/jpeg'}:
            return Response(
                {'detail': 'Preview is available for PDF and image files only.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        response = FileResponse(
            project_file.file.open('rb'),
            as_attachment=False,
            filename=project_file.original_name,
            content_type=content_type,
        )
        response['X-Content-Type-Options'] = 'nosniff'
        return response


class ProjectNoteViewSet(ProjectResourceViewSet):
    queryset = ProjectNote.objects.all()
    resource_model = ProjectNote
    serializer_class = ProjectNoteSerializer
