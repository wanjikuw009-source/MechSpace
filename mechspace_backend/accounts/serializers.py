from rest_framework import serializers

from projects.models import Project

from .models import UserProfile


class UserProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    skills = serializers.ListField(
        child=serializers.CharField(max_length=60),
        allow_empty=True,
        max_length=30,
        required=False,
    )
    interests = serializers.ListField(
        child=serializers.CharField(max_length=60),
        allow_empty=True,
        max_length=30,
        required=False,
    )
    account_type = serializers.CharField(
        source='get_account_type_display',
        read_only=True,
    )
    date_joined = serializers.DateTimeField(
        source='user.date_joined',
        read_only=True,
    )

    class Meta:
        model = UserProfile
        fields = [
            'username',
            'display_name',
            'headline',
            'bio',
            'skills',
            'interests',
            'account_type',
            'date_joined',
        ]
        read_only_fields = ['username', 'account_type', 'date_joined']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not data['display_name']:
            data['display_name'] = (
                instance.user.get_full_name().strip()
                or instance.user.username
            )
        return data

    def validate_skills(self, value):
        return self._validate_tag_list(value, 'skills')

    def validate_interests(self, value):
        return self._validate_tag_list(value, 'interests')

    def _validate_tag_list(self, values, field_name):
        normalized_values = [value.strip() for value in values]
        if any(not value for value in normalized_values):
            raise serializers.ValidationError(
                'Entries cannot be empty or whitespace.'
            )
        if len({value.casefold() for value in normalized_values}) != len(
            normalized_values
        ):
            raise serializers.ValidationError(
                'Entries must be unique.'
            )
        return normalized_values


class PublicProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = [
            'id',
            'name',
            'description',
            'project_type',
            'status',
            'created_at',
        ]


class PublicEngineerProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    display_name = serializers.SerializerMethodField()
    account_type = serializers.CharField(
        source='get_account_type_display',
        read_only=True,
    )
    date_joined = serializers.DateTimeField(
        source='user.date_joined',
        read_only=True,
    )
    portfolio_projects = serializers.SerializerMethodField()

    class Meta:
        model = UserProfile
        fields = [
            'username',
            'display_name',
            'headline',
            'bio',
            'skills',
            'interests',
            'account_type',
            'date_joined',
            'portfolio_projects',
        ]

    def get_display_name(self, profile):
        return (
            profile.display_name
            or profile.user.get_full_name().strip()
            or profile.user.username
        )

    def get_portfolio_projects(self, profile):
        projects = Project.objects.filter(
            owner=profile.user,
            visibility='public',
        ).order_by('-created_at')
        return PublicProjectSerializer(projects, many=True).data

