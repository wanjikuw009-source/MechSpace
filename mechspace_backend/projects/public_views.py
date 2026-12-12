from django.db.models import CharField, F, Q, Value
from django.db.models.functions import Coalesce, Concat, NullIf, Trim
from rest_framework import generics, serializers
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny

from .models import Project
from .permissions import IsPublicProjectReadOnly
from .public_serializers import (
    PublicProjectDetailSerializer,
    PublicProjectListSerializer,
)


class PublicProjectFilterSerializer(serializers.Serializer):
    search = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=200,
        default='',
    )
    category = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=100,
        default='',
    )
    status = serializers.ChoiceField(
        choices=[('', 'Any status'), *Project.STATUS_CHOICES],
        required=False,
        default='',
    )
    ordering = serializers.ChoiceField(
        choices=[
            ('newest', 'Newest first'),
            ('oldest', 'Oldest first'),
        ],
        required=False,
        default='newest',
    )


class PublicProjectPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = 'page_size'
    max_page_size = 48


class PublicProjectListView(generics.ListAPIView):
    serializer_class = PublicProjectListSerializer
    permission_classes = [AllowAny, IsPublicProjectReadOnly]
    pagination_class = PublicProjectPagination

    def list(self, request, *args, **kwargs):
        filters = PublicProjectFilterSerializer(data=request.query_params)
        filters.is_valid(raise_exception=True)
        self.project_filters = filters.validated_data

        response = super().list(request, *args, **kwargs)
        response.data['categories'] = list(
            Project.objects.filter(
                visibility='public',
                owner__is_active=True,
            )
            .exclude(project_type='')
            .order_by('project_type')
            .values_list('project_type', flat=True)
            .distinct()
        )
        return response

    def get_queryset(self):
        queryset = Project.objects.filter(
            visibility='public',
            owner__is_active=True,
        ).select_related('owner', 'owner__profile').annotate(
            creator_display_name=Coalesce(
                NullIf(F('owner__profile__display_name'), Value('')),
                NullIf(
                    Trim(
                        Concat(
                            'owner__first_name',
                            Value(' '),
                            'owner__last_name',
                        )
                    ),
                    Value(''),
                ),
                F('owner__username'),
                output_field=CharField(),
            )
        )
        filters = self.project_filters
        search = filters['search']
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search)
                | Q(description__icontains=search)
                | Q(owner__username__icontains=search)
                | Q(creator_display_name__icontains=search)
            )
        if filters['category']:
            queryset = queryset.filter(project_type=filters['category'])
        if filters['status']:
            queryset = queryset.filter(status=filters['status'])

        ordering = (
            ('created_at', 'id')
            if filters['ordering'] == 'oldest'
            else ('-created_at', '-id')
        )
        return queryset.order_by(*ordering)


class PublicProjectDetailView(generics.RetrieveAPIView):
    serializer_class = PublicProjectDetailSerializer
    permission_classes = [AllowAny, IsPublicProjectReadOnly]
    queryset = Project.objects.filter(
        visibility='public',
        owner__is_active=True,
    ).select_related('owner', 'owner__profile')
