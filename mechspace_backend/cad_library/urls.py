from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CADModelViewSet


router = DefaultRouter()
router.register('cad-models', CADModelViewSet, basename='cad-model')

urlpatterns = [
    path('', include(router.urls)),
]
