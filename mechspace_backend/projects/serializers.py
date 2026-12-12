from pathlib import Path

from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import (
    Project,
    ProjectCollaborator,
    Calculation,
    DesignParameter,
    ProjectFile,
    ProjectNote,
)


ALLOWED_PROJECT_FILE_EXTENSIONS = {
    '.pdf', '.dwg', '.dxf', '.step', '.stp', '.stl',
    '.xlsx', '.xls', '.docx', '.doc', '.png', '.jpg',
    '.jpeg', '.zip',
}
MAX_PROJECT_FILE_SIZE = 50 * 1024 * 1024


class ProjectSerializer(serializers.ModelSerializer):
    access_role = serializers.SerializerMethodField()
    can_view_files = serializers.SerializerMethodField()
    can_download_files = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = [
            'id',
            'name',
            'description',
            'project_type',
            'status',
            'visibility',
            'public_calculations',
            'public_design_parameters',
            'created_at',
            'updated_at',
            'access_role',
            'can_view_files',
            'can_download_files',
        ]
        read_only_fields = [
            'created_at',
            'updated_at',
            'access_role',
            'can_view_files',
            'can_download_files',
        ]

    def _collaborator(self, project):
        request = self.context.get('request')
        if request is None or not request.user.is_authenticated:
            return None
        if project.owner_id == request.user.pk:
            return None

        cache_name = f'_collaborator_for_user_{request.user.pk}'
        if not hasattr(project, cache_name):
            setattr(
                project,
                cache_name,
                ProjectCollaborator.objects.filter(
                    project=project,
                    user=request.user,
                ).first(),
            )
        return getattr(project, cache_name)

    def get_access_role(self, project):
        request = self.context.get('request')
        if request and project.owner_id == request.user.pk:
            return 'owner'
        return 'viewer' if self._collaborator(project) else None

    def get_can_view_files(self, project):
        request = self.context.get('request')
        if request and project.owner_id == request.user.pk:
            return True
        collaborator = self._collaborator(project)
        return bool(collaborator and collaborator.can_view_files)

    def get_can_download_files(self, project):
        request = self.context.get('request')
        if request and project.owner_id == request.user.pk:
            return True
        collaborator = self._collaborator(project)
        return bool(collaborator and collaborator.can_download_files)


class ProjectCollaboratorSerializer(serializers.ModelSerializer):
    username = serializers.CharField(write_only=True, max_length=150)
    collaborator_username = serializers.CharField(
        source='user.username',
        read_only=True,
    )

    class Meta:
        model = ProjectCollaborator
        fields = [
            'id',
            'username',
            'collaborator_username',
            'can_view_files',
            'can_download_files',
            'created_at',
        ]
        read_only_fields = ['id', 'collaborator_username', 'created_at']

    def validate_username(self, value):
        user_model = get_user_model()
        user = user_model.objects.filter(
            username__iexact=value.strip()
        ).first()
        if user is None:
            raise serializers.ValidationError(
                'No account exists with this username.'
            )
        if user.pk == self.context['project'].owner_id:
            raise serializers.ValidationError(
                'You cannot add the project owner as a collaborator.'
            )
        return user

    def validate(self, attrs):
        can_view_files = attrs.get('can_view_files', True)
        can_download_files = attrs.get('can_download_files', False)
        if can_download_files and not can_view_files:
            raise serializers.ValidationError({
                'can_download_files': (
                    'File downloads require file viewing to be enabled.'
                ),
            })
        return attrs

    def create(self, validated_data):
        user = validated_data.pop('username')
        project = self.context['project']
        collaborator, _ = ProjectCollaborator.objects.update_or_create(
            project=project,
            user=user,
            defaults={
                'can_view_files': validated_data.get(
                    'can_view_files',
                    True,
                ),
                'can_download_files': validated_data.get(
                    'can_download_files',
                    False,
                ),
            },
        )
        return collaborator


class CalculationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Calculation
        fields = '__all__'
        read_only_fields = ['created_at', 'project']


class DesignParameterSerializer(serializers.ModelSerializer):
    class Meta:
        model = DesignParameter
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at', 'project']


class ProjectFileSerializer(serializers.ModelSerializer):
    file = serializers.FileField(write_only=True)
    file_size = serializers.SerializerMethodField()
    file_type = serializers.SerializerMethodField()

    class Meta:
        model = ProjectFile
        fields = [
            'id',
            'project',
            'file',
            'original_name',
            'description',
            'file_size',
            'file_type',
            'created_at',
        ]
        read_only_fields = [
            'project',
            'original_name',
            'file_size',
            'file_type',
            'created_at',
        ]

    def validate_file(self, uploaded_file):
        extension = Path(uploaded_file.name).suffix.lower()
        if extension not in ALLOWED_PROJECT_FILE_EXTENSIONS:
            allowed = ', '.join(sorted(ALLOWED_PROJECT_FILE_EXTENSIONS))
            raise serializers.ValidationError(
                f'Unsupported file type. Allowed extensions: {allowed}.'
            )
        if uploaded_file.size > MAX_PROJECT_FILE_SIZE:
            raise serializers.ValidationError(
                'File size must not exceed 50 MB.'
            )
        return uploaded_file

    def create(self, validated_data):
        uploaded_file = validated_data.pop('file')
        return ProjectFile.objects.create(
            original_name=uploaded_file.name,
            file=uploaded_file,
            **validated_data,
        )

    def get_file_size(self, instance):
        return instance.file.size

    def get_file_type(self, instance):
        return Path(instance.original_name).suffix.lstrip('.').upper()


class ProjectNoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProjectNote
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at', 'project']        