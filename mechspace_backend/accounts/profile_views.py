from django.shortcuts import get_object_or_404
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import UserProfile
from .serializers import (
    PublicEngineerProfileSerializer,
    UserProfileSerializer,
)


class CurrentProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_object_or_404(
            UserProfile.objects.select_related('user'),
            user=request.user,
        )
        return Response(UserProfileSerializer(profile).data)

    def patch(self, request):
        profile = get_object_or_404(
            UserProfile.objects.select_related('user'),
            user=request.user,
        )
        serializer = UserProfileSerializer(
            profile,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class PublicEngineerProfileView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, username):
        profile = get_object_or_404(
            UserProfile.objects.select_related('user'),
            user__username=username,
            user__is_active=True,
        )
        return Response(
            PublicEngineerProfileSerializer(
                profile,
                context={'request': request},
            ).data
        )
