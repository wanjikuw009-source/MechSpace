from django.db.models import Q
from django.http import FileResponse
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticatedOrReadOnly
from rest_framework.response import Response

from .models import CAD_CATEGORIES, CADModel
from .permissions import IsCADModelOwnerOrReadOnly
from .serializers import CADModelSerializer
from engineering_community.services import record_activity, remove_activity


class CADModelPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class CADModelFilterSerializer(serializers.Serializer):
    search = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=200,
        default='',
    )
    category = serializers.ChoiceField(
        choices=[('', 'All categories'), *CAD_CATEGORIES],
        required=False,
        default='',
    )


class CADModelViewSet(viewsets.ModelViewSet):
    serializer_class = CADModelSerializer
    pagination_class = CADModelPagination
    permission_classes = [IsAuthenticatedOrReadOnly, IsCADModelOwnerOrReadOnly]
    http_method_names = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = CADModel.objects.select_related('owner')
        if self.request.user.is_authenticated:
            queryset = queryset.filter(
                Q(visibility='public') | Q(owner=self.request.user)
            )
        else:
            queryset = queryset.filter(visibility='public')

        filters = getattr(self, 'model_filters', {})
        search = filters.get('search', '')
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(tags__icontains=search)
            )
        if filters.get('category'):
            queryset = queryset.filter(category=filters['category'])
        return queryset.order_by('-created_at', '-id')

    def list(self, request, *args, **kwargs):
        filter_serializer = CADModelFilterSerializer(data=request.query_params)
        filter_serializer.is_valid(raise_exception=True)
        self.model_filters = filter_serializer.validated_data
        return super().list(request, *args, **kwargs)

    def perform_create(self, serializer):
        model = serializer.save(owner=self.request.user)
        if model.visibility == 'public':
            record_activity(
                self.request.user,
                'cad_model_published',
                cad_model=model,
            )

    def perform_update(self, serializer):
        model = serializer.save()
        if model.visibility == 'public':
            record_activity(
                self.request.user,
                'cad_model_published',
                cad_model=model,
            )
        else:
            remove_activity(cad_model=model)

    @action(detail=True, methods=['get'], url_path='download')
    def download(self, request, pk=None):
        model = self.get_object()
        is_owner = request.user.is_authenticated and model.owner_id == request.user.pk
        if not is_owner and not (
            model.visibility == 'public' and model.download_allowed
        ):
            raise PermissionDenied('The owner has not enabled downloads for this model.')

        response = FileResponse(
            model.file.open('rb'),
            as_attachment=True,
            filename=model.original_filename,
            content_type='application/octet-stream',
        )
        response['X-Content-Type-Options'] = 'nosniff'
        response['Cache-Control'] = 'private, no-store'
        return response
