from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ChallengeCommentViewSet,
    ChallengeReportCreateView,
    ChallengeSubmissionFileViewSet,
    ChallengeSubmissionViewSet,
    ChallengeViewSet,
    OwnedProjectsView,
)

router = DefaultRouter()
router.register('challenges', ChallengeViewSet, basename='challenge')
router.register(
    'challenge-submissions',
    ChallengeSubmissionViewSet,
    basename='challenge-submission',
)
router.register(
    'challenge-files',
    ChallengeSubmissionFileViewSet,
    basename='challenge-file',
)
router.register(
    'challenge-comments',
    ChallengeCommentViewSet,
    basename='challenge-comment',
)

urlpatterns = [
    path('my-owned-projects/', OwnedProjectsView.as_view(), name='challenge-owned-projects'),
    path('challenge-reports/', ChallengeReportCreateView.as_view(), name='challenge-report-create'),
    path('', include(router.urls)),
]
