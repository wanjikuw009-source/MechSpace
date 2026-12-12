import os
from pathlib import Path
import re

from django.utils.html import strip_tags
from rest_framework import serializers

from accounts.models import UserProfile
from projects.models import Project

from .models import (
    CHALLENGE_CATEGORIES,
    CHALLENGE_DIFFICULTIES,
    Challenge,
    ChallengeComment,
    ChallengeParticipation,
    ChallengeReport,
    ChallengeSubmission,
    ChallengeSubmissionFile,
)


MAX_CHALLENGE_FILE_SIZE = 20 * 1024 * 1024
MAX_FILES_PER_SUBMISSION = 10
ALLOWED_CHALLENGE_FILES = {
    '.pdf': ('application/pdf', b'%PDF-'),
    '.png': ('image/png', b'\x89PNG\r\n\x1a\n'),
    '.jpg': ('image/jpeg', b'\xff\xd8\xff'),
    '.jpeg': ('image/jpeg', b'\xff\xd8\xff'),
    '.dwg': ('application/octet-stream', None),
    '.dxf': ('application/octet-stream', None),
    '.step': ('application/octet-stream', None),
    '.stp': ('application/octet-stream', None),
    '.stl': ('application/octet-stream', None),
}
HTML_TAG_PATTERN = re.compile(r'</?[a-zA-Z][^>]*>')


def validate_plain_text(value):
    if HTML_TAG_PATTERN.search(value) or strip_tags(value) != value:
        raise serializers.ValidationError(
            'HTML markup is not allowed. Enter plain text instead.'
        )
    return value


def public_display_name(user):
    try:
        profile = user.profile
    except UserProfile.DoesNotExist:
        profile = None
    return (
        (profile.display_name.strip() if profile else '')
        or user.get_full_name().strip()
        or user.username
    )


class ChallengeListSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source='get_category_display', read_only=True)
    difficulty_label = serializers.CharField(source='get_difficulty_display', read_only=True)
    status = serializers.CharField(read_only=True)
    participant_count = serializers.IntegerField(read_only=True)
    submission_count = serializers.IntegerField(read_only=True)
    is_participating = serializers.SerializerMethodField()
    my_submission_id = serializers.SerializerMethodField()

    class Meta:
        model = Challenge
        fields = (
            'id',
            'title',
            'description',
            'category',
            'category_label',
            'difficulty',
            'difficulty_label',
            'start_at',
            'deadline',
            'status',
            'is_featured',
            'participant_count',
            'submission_count',
            'is_participating',
            'my_submission_id',
            'created_at',
        )
        read_only_fields = fields

    def _participation(self, challenge):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        return ChallengeParticipation.objects.filter(
            challenge=challenge,
            user=request.user,
        ).select_related('submission').first()

    def get_is_participating(self, challenge):
        return self._participation(challenge) is not None

    def get_my_submission_id(self, challenge):
        participation = self._participation(challenge)
        if participation is None:
            return None
        return ChallengeSubmission.objects.filter(
            participation=participation,
        ).values_list('id', flat=True).first()


class ChallengeDetailSerializer(ChallengeListSerializer):
    class Meta(ChallengeListSerializer.Meta):
        fields = ChallengeListSerializer.Meta.fields + (
            'problem_statement',
            'requirements',
            'constraints',
            'submission_instructions',
            'is_published',
            'is_closed',
        )


class ChallengeSubmissionFileReadSerializer(serializers.ModelSerializer):
    extension = serializers.SerializerMethodField()
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = ChallengeSubmissionFile
        fields = (
            'id',
            'original_name',
            'content_type',
            'file_size',
            'extension',
            'is_shared',
            'uploaded_at',
            'download_url',
        )
        read_only_fields = fields

    def get_extension(self, instance):
        return Path(instance.original_name).suffix.lstrip('.').upper()

    def get_download_url(self, instance):
        from rest_framework.reverse import reverse

        request = self.context.get('request')
        return reverse(
            'challenge-file-download',
            kwargs={'pk': instance.pk},
            request=request,
        )


class ChallengeSubmissionReadSerializer(serializers.ModelSerializer):
    challenge_id = serializers.IntegerField(
        source='participation.challenge_id',
        read_only=True,
    )
    author_username = serializers.CharField(
        source='participation.user.username',
        read_only=True,
    )
    author_display_name = serializers.SerializerMethodField()
    linked_project = serializers.SerializerMethodField()
    linked_project_id = serializers.SerializerMethodField()
    files = serializers.SerializerMethodField()
    appreciation_count = serializers.IntegerField(read_only=True)
    comment_count = serializers.IntegerField(read_only=True)
    has_appreciated = serializers.SerializerMethodField()

    class Meta:
        model = ChallengeSubmission
        fields = (
            'id',
            'challenge_id',
            'title',
            'description',
            'author_username',
            'author_display_name',
            'linked_project',
            'linked_project_id',
            'files',
            'appreciation_count',
            'comment_count',
            'has_appreciated',
            'is_winner',
            'is_highlighted',
            'submitted_at',
            'updated_at',
        )
        read_only_fields = fields

    def get_author_display_name(self, submission):
        return public_display_name(submission.participation.user)

    def get_linked_project(self, submission):
        project = submission.linked_project
        if (
            project is None
            or project.visibility != 'public'
            or not project.owner.is_active
        ):
            return None
        return {
            'id': project.id,
            'name': project.name,
            'project_type': project.project_type,
            'creator_username': project.owner.username,
        }

    def get_linked_project_id(self, submission):
        request = self.context.get('request')
        if (
            request
            and request.user.is_authenticated
            and request.user.pk == submission.participation.user_id
        ):
            return submission.linked_project_id
        return None

    def get_files(self, submission):
        request = self.context.get('request')
        is_owner = bool(
            request
            and request.user.is_authenticated
            and request.user.pk == submission.participation.user_id
        )
        files = list(submission.files.all())
        if not is_owner:
            files = [uploaded_file for uploaded_file in files if uploaded_file.is_shared]
        return ChallengeSubmissionFileReadSerializer(
            files,
            many=True,
            context=self.context,
        ).data

    def get_has_appreciated(self, submission):
        request = self.context.get('request')
        return bool(
            request
            and request.user.is_authenticated
            and submission.reactions.filter(user=request.user).exists()
        )


class ChallengeSubmissionCreateSerializer(serializers.ModelSerializer):
    challenge = serializers.PrimaryKeyRelatedField(
        queryset=Challenge.objects.filter(is_published=True),
        write_only=True,
    )
    linked_project = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.none(),
        required=False,
        allow_null=True,
    )
    title = serializers.CharField(min_length=4, max_length=200)
    description = serializers.CharField(min_length=20, max_length=12000)

    class Meta:
        model = ChallengeSubmission
        fields = ('challenge', 'title', 'description', 'linked_project')

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            fields['linked_project'].queryset = Project.objects.filter(
                owner=request.user,
            )
        return fields

    def validate_title(self, value):
        return validate_plain_text(value)

    def validate_description(self, value):
        return validate_plain_text(value)

    def validate(self, attrs):
        challenge = attrs['challenge']
        if not challenge.accepts_participation:
            raise serializers.ValidationError(
                'Submissions are only accepted while the challenge is open.'
            )
        return attrs

    def create(self, validated_data):
        validated_data.pop('challenge')
        return ChallengeSubmission.objects.create(**validated_data)


class ChallengeSubmissionUpdateSerializer(serializers.ModelSerializer):
    linked_project = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.none(),
        required=False,
        allow_null=True,
    )
    title = serializers.CharField(min_length=4, max_length=200, required=False)
    description = serializers.CharField(
        min_length=20,
        max_length=12000,
        required=False,
    )

    class Meta:
        model = ChallengeSubmission
        fields = ('title', 'description', 'linked_project')

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            fields['linked_project'].queryset = Project.objects.filter(
                owner=request.user,
            )
        return fields

    def validate_title(self, value):
        return validate_plain_text(value)

    def validate_description(self, value):
        return validate_plain_text(value)


class ChallengeSubmissionFileCreateSerializer(serializers.ModelSerializer):
    submission = serializers.PrimaryKeyRelatedField(
        queryset=ChallengeSubmission.objects.none(),
        write_only=True,
    )
    file = serializers.FileField(write_only=True)
    is_shared = serializers.BooleanField(required=False, default=False)

    class Meta:
        model = ChallengeSubmissionFile
        fields = ('submission', 'file', 'is_shared')

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            fields['submission'].queryset = ChallengeSubmission.objects.filter(
                participation__user=request.user,
            ).select_related('participation__challenge')
        return fields

    def validate_file(self, uploaded_file):
        extension = Path(uploaded_file.name).suffix.lower()
        allowed = ALLOWED_CHALLENGE_FILES.get(extension)
        if allowed is None:
            extensions = ', '.join(sorted(ALLOWED_CHALLENGE_FILES))
            raise serializers.ValidationError(
                f'Unsupported file type. Allowed extensions: {extensions}.'
            )
        if uploaded_file.size > MAX_CHALLENGE_FILE_SIZE:
            raise serializers.ValidationError('File size must not exceed 20 MB.')

        content_type, signature = allowed
        if signature is not None:
            uploaded_file.seek(0)
            header = uploaded_file.read(len(signature))
            uploaded_file.seek(0)
            if not header.startswith(signature):
                raise serializers.ValidationError(
                    'The file contents do not match the selected file type.'
                )
        self._validated_content_type = content_type
        return uploaded_file

    def validate_submission(self, submission):
        challenge = submission.participation.challenge
        if not challenge.accepts_participation:
            raise serializers.ValidationError(
                'Files can only be uploaded while the challenge is open.'
            )
        if submission.files.count() >= MAX_FILES_PER_SUBMISSION:
            raise serializers.ValidationError(
                f'A submission can contain at most {MAX_FILES_PER_SUBMISSION} files.'
            )
        return submission

    def create(self, validated_data):
        uploaded_file = validated_data.pop('file')
        submission = validated_data.pop('submission')
        original_name = os.path.basename(uploaded_file.name.replace('\\', '/'))[:255]
        return ChallengeSubmissionFile.objects.create(
            submission=submission,
            file=uploaded_file,
            original_name=original_name,
            content_type=self._validated_content_type,
            file_size=uploaded_file.size,
            **validated_data,
        )


class ChallengeSubmissionFileShareSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChallengeSubmissionFile
        fields = ('is_shared',)


class ChallengeCommentReadSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='author.username', read_only=True)
    author_display_name = serializers.SerializerMethodField()

    class Meta:
        model = ChallengeComment
        fields = (
            'id',
            'body',
            'author_username',
            'author_display_name',
            'created_at',
            'updated_at',
        )
        read_only_fields = fields

    def get_author_display_name(self, comment):
        return public_display_name(comment.author)


class ChallengeCommentWriteSerializer(serializers.ModelSerializer):
    body = serializers.CharField(min_length=2, max_length=3000)

    class Meta:
        model = ChallengeComment
        fields = ('body',)

    def validate_body(self, value):
        return validate_plain_text(value)


class ChallengeReportSerializer(serializers.ModelSerializer):
    target_type = serializers.ChoiceField(
        choices=('submission', 'comment'),
        write_only=True,
    )
    target_id = serializers.IntegerField(min_value=1, write_only=True)

    class Meta:
        model = ChallengeReport
        fields = ('id', 'target_type', 'target_id', 'reason', 'details')
        read_only_fields = ('id',)
        extra_kwargs = {
            'details': {'max_length': 1000, 'required': False, 'allow_blank': True},
        }

    def validate_details(self, value):
        return validate_plain_text(value)

    def validate(self, attrs):
        target_type = attrs['target_type']
        target_id = attrs['target_id']
        if target_type == 'submission':
            target = ChallengeSubmission.objects.filter(
                pk=target_id,
                participation__challenge__is_published=True,
            ).select_related('participation__user').first()
        else:
            target = ChallengeComment.objects.filter(
                pk=target_id,
                challenge__is_published=True,
            ).select_related('author').first()

        if target is None:
            raise serializers.ValidationError(
                {'target_id': 'The reported content does not exist.'}
            )
        owner_id = (
            target.participation.user_id
            if target_type == 'submission'
            else target.author_id
        )
        if owner_id == self.context['request'].user.id:
            raise serializers.ValidationError('You cannot report your own content.')
        attrs['_target'] = target
        return attrs

    def create(self, validated_data):
        target = validated_data.pop('_target')
        target_type = validated_data.pop('target_type')
        validated_data.pop('target_id')
        validated_data['target_type'] = target_type
        validated_data['target_id'] = target.pk
        if target_type == 'submission':
            validated_data['submission'] = target
            validated_data['target_snapshot'] = target.title
        else:
            validated_data['comment'] = target
            validated_data['target_snapshot'] = target.body[:1000]
        return ChallengeReport.objects.create(
            reporter=self.context['request'].user,
            **validated_data,
        )


class OwnedProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = ('id', 'name', 'project_type', 'visibility')
        read_only_fields = fields
