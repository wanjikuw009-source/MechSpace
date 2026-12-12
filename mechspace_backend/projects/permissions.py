from django.shortcuts import get_object_or_404
from django.db.models import Q
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import Project, ProjectCollaborator, ProjectFile


class IsOwnerOrSharedViewerReadOnly(BasePermission):
    message = 'Viewer access is read-only.'

    def has_permission(self, request, view):
        if (
            request.method in SAFE_METHODS
            or getattr(view, 'action', None) != 'create'
            or not getattr(view, 'project_scoped_resource', False)
        ):
            return True
        project_id = request.data.get('project')
        try:
            project_id = int(project_id)
        except (TypeError, ValueError):
            return True

        project = Project.objects.filter(pk=project_id).only('owner_id').first()
        if project is None or project.owner_id == request.user.pk:
            return True

        return not ProjectCollaborator.objects.filter(
            project=project,
            user=request.user,
        ).exists()

    def has_object_permission(self, request, view, obj):
        project = obj if isinstance(obj, Project) else obj.project
        if project.owner_id == request.user.pk:
            return True

        if getattr(view, 'action', None) == 'collaborators':
            return False

        collaborator = ProjectCollaborator.objects.filter(
            project=project,
            user=request.user,
        ).first()
        if collaborator is None or request.method not in SAFE_METHODS:
            return False

        if isinstance(obj, ProjectFile):
            return collaborator.can_view_files

        return True


class IsPublicProjectReadOnly(BasePermission):
    message = 'Public project information is read-only.'

    def has_permission(self, request, view):
        return request.method in SAFE_METHODS


def project_queryset_for_user(user):
    return Project.objects.filter(
        Q(owner=user) | Q(collaborators__user=user)
    ).distinct()


def get_owner_project_or_forbidden(user, project_id):
    project = get_object_or_404(
        project_queryset_for_user(user),
        pk=project_id,
    )
    if project.owner_id != user.pk:
        raise PermissionDenied('Viewer access is read-only.')
    return project
