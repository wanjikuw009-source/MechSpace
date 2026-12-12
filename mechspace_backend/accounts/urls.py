from django.urls import path

from .profile_views import CurrentProfileView, PublicEngineerProfileView


urlpatterns = [
    path('profile/', CurrentProfileView.as_view(), name='current-profile'),
    path(
        'engineers/<str:username>/',
        PublicEngineerProfileView.as_view(),
        name='public-engineer-profile',
    ),
]
