from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsCADModelOwnerOrReadOnly(BasePermission):
    def has_object_permission(self, request, view, obj):
        return (
            request.method in SAFE_METHODS
            or (
                request.user.is_authenticated
                and obj.owner_id == request.user.pk
            )
        )
