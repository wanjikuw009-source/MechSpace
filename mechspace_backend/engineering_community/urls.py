from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ActivityFeedView,
    CommunityReportCreateView,
    DiscussionReplyViewSet,
    DiscussionViewSet,
    EngineerDirectoryView,
    EngineeringGroupViewSet,
    NotificationViewSet,
    TutorialViewSet,
)


router = DefaultRouter()
router.register('social/groups', EngineeringGroupViewSet, basename='engineering-group')
router.register('social/discussions', DiscussionViewSet, basename='engineering-discussion')
router.register(
    'social/discussion-replies',
    DiscussionReplyViewSet,
    basename='engineering-discussion-reply',
)
router.register('social/tutorials', TutorialViewSet, basename='engineering-tutorial')
router.register(
    'social/notifications',
    NotificationViewSet,
    basename='engineering-notification',
)

urlpatterns = [
    path('social/engineers/', EngineerDirectoryView.as_view(), name='engineer-directory'),
    path('social/feed/', ActivityFeedView.as_view(), name='engineering-community-feed'),
    path(
        'social/reports/',
        CommunityReportCreateView.as_view(),
        name='engineering-community-report',
    ),
    path('', include(router.urls)),
]
