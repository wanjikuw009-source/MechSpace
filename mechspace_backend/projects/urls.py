from rest_framework.routers import DefaultRouter
from django.urls import path

from .views import (
    ProjectViewSet,
    CalculationViewSet,
    DesignParameterViewSet,
    ProjectFileViewSet,
    ProjectNoteViewSet
)
from .public_views import PublicProjectDetailView, PublicProjectListView

router = DefaultRouter()

router.register(r'projects', ProjectViewSet, basename='project')
router.register(r'calculations', CalculationViewSet, basename='calculation')
router.register(
    r'design-parameters',
    DesignParameterViewSet,
    basename='design-parameter'
)
router.register(
    r'project-files',
    ProjectFileViewSet,
    basename='project-file'
)
router.register(
    r'notes',
    ProjectNoteViewSet,
    basename='project-note'
)

urlpatterns = [
    path(
        'explore/projects/',
        PublicProjectListView.as_view(),
        name='public-project-list',
    ),
    path(
        'explore/projects/<int:pk>/',
        PublicProjectDetailView.as_view(),
        name='public-project-detail',
    ),
    *router.urls,
]