from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsSubmissionOwner(BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        if (
            not request.user.is_authenticated
            or obj.participation.user_id != request.user.id
        ):
            return False
        if request.method in {'PUT', 'PATCH'}:
            return obj.participation.challenge.accepts_participation
        return True


class ChallengeFileAccessPermission(BasePermission):
    def has_object_permission(self, request, view, obj):
        is_owner = (
            request.user.is_authenticated
            and obj.submission.participation.user_id == request.user.id
        )
        if request.method in SAFE_METHODS:
            return obj.is_shared or is_owner
        return (
            is_owner
            and obj.submission.participation.challenge.accepts_participation
        )


class IsCommentAuthor(BasePermission):
    def has_object_permission(self, request, view, obj):
        return (
            request.user.is_authenticated
            and obj.author_id == request.user.id
        )
