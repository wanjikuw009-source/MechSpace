import re

from django.utils.html import strip_tags
from rest_framework import serializers

from accounts.models import UserProfile

from .models import (
    GROUP_CATEGORIES,
    TUTORIAL_CATEGORIES,
    ContentReport,
    Discussion,
    DiscussionReply,
    EngineeringGroup,
    GroupMembership,
    Tutorial,
)


HTML_TAG_PATTERN = re.compile(r'</?[a-zA-Z][^>]*>')
ALLOWED_IMAGE_TYPES = {
    'image/jpeg': (b'\xff\xd8\xff',),
    'image/png': (b'\x89PNG\r\n\x1a\n',),
    'image/webp': (b'RIFF',),
}
MAX_COVER_SIZE = 5 * 1024 * 1024


def validate_plain_text(value):
    if HTML_TAG_PATTERN.search(value) or strip_tags(value) != value:
        raise serializers.ValidationError(
            'HTML markup is not allowed. Enter plain text instead.'
        )
    return value


def display_name(user):
    try:
        profile = user.profile
    except UserProfile.DoesNotExist:
        profile = None
    return (
        (profile.display_name.strip() if profile else '')
        or user.get_full_name().strip()
        or user.username
    )


class EngineerCardSerializer(serializers.Serializer):
    username = serializers.CharField()
    display_name = serializers.SerializerMethodField()
    headline = serializers.SerializerMethodField()

    def get_display_name(self, user):
        return display_name(user)

    def get_headline(self, user):
        try:
            return user.profile.headline
        except UserProfile.DoesNotExist:
            return ''


class GroupSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source='get_category_display', read_only=True)
    owner_username = serializers.CharField(source='owner.username', read_only=True)
    owner_display_name = serializers.SerializerMethodField()
    member_count = serializers.IntegerField(read_only=True)
    discussion_count = serializers.IntegerField(read_only=True)
    membership_status = serializers.SerializerMethodField()
    viewer_role = serializers.SerializerMethodField()
    cover_url = serializers.SerializerMethodField()

    class Meta:
        model = EngineeringGroup
        fields = (
            'id',
            'name',
            'description',
            'category',
            'category_label',
            'cover_url',
            'visibility',
            'owner_username',
            'owner_display_name',
            'member_count',
            'discussion_count',
            'membership_status',
            'viewer_role',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'owner_username',
            'owner_display_name',
            'member_count',
            'discussion_count',
            'membership_status',
            'viewer_role',
            'created_at',
            'updated_at',
        )

    def get_owner_display_name(self, group):
        return display_name(group.owner)

    def get_membership_status(self, group):
        memberships = getattr(group, '_viewer_memberships', [])
        return memberships[0].status if memberships else None

    def get_viewer_role(self, group):
        request = self.context.get('request')
        if request and request.user.is_authenticated and group.owner_id == request.user.pk:
            return 'owner'
        memberships = getattr(group, '_viewer_memberships', [])
        return memberships[0].role if memberships else None

    def get_cover_url(self, group):
        if not group.cover_image:
            return None
        from rest_framework.reverse import reverse

        return reverse(
            'engineering-group-cover',
            kwargs={'pk': group.pk},
            request=self.context.get('request'),
        )

    def validate_name(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 3:
            raise serializers.ValidationError('Group name must be at least 3 characters.')
        return value

    def validate_description(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 10:
            raise serializers.ValidationError(
                'Group description must be at least 10 characters.'
            )
        return value

    def validate_category(self, value):
        if value not in {category for category, _label in GROUP_CATEGORIES}:
            raise serializers.ValidationError('Choose a valid group category.')
        return value

    def validate_cover_image(self, uploaded_file):
        return validate_cover_image(uploaded_file)


def validate_cover_image(uploaded_file):
    if uploaded_file.size > MAX_COVER_SIZE:
        raise serializers.ValidationError('Cover images must not exceed 5 MB.')
    content_type = getattr(uploaded_file, 'content_type', '')
    signatures = ALLOWED_IMAGE_TYPES.get(content_type)
    if not signatures:
        raise serializers.ValidationError(
            'Use a JPEG, PNG, or WebP image for the cover.'
        )
    uploaded_file.seek(0)
    header = uploaded_file.read(12)
    uploaded_file.seek(0)
    if not any(header.startswith(signature) for signature in signatures):
        raise serializers.ValidationError(
            'The uploaded file does not match its image content type.'
        )
    if content_type == 'image/webp' and header[8:12] != b'WEBP':
        raise serializers.ValidationError(
            'The uploaded file is not a valid WebP image.'
        )
    return uploaded_file


class GroupMemberSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    display_name = serializers.SerializerMethodField()
    headline = serializers.SerializerMethodField()

    class Meta:
        model = GroupMembership
        fields = (
            'id',
            'username',
            'display_name',
            'headline',
            'status',
            'role',
            'joined_at',
        )
        read_only_fields = fields

    def get_display_name(self, membership):
        return display_name(membership.user)

    def get_headline(self, membership):
        try:
            return membership.user.profile.headline
        except UserProfile.DoesNotExist:
            return ''


class DiscussionSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='author.username', read_only=True)
    author_display_name = serializers.SerializerMethodField()
    reply_count = serializers.IntegerField(read_only=True)
    reaction_count = serializers.IntegerField(read_only=True)
    has_reacted = serializers.SerializerMethodField()

    class Meta:
        model = Discussion
        fields = (
            'id',
            'group',
            'title',
            'body',
            'author_username',
            'author_display_name',
            'reply_count',
            'reaction_count',
            'has_reacted',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'author_username',
            'author_display_name',
            'reply_count',
            'reaction_count',
            'has_reacted',
            'created_at',
            'updated_at',
        )

    def get_author_display_name(self, discussion):
        return display_name(discussion.author)

    def get_has_reacted(self, discussion):
        request = self.context.get('request')
        annotated = getattr(discussion, 'has_reacted', None)
        if annotated is not None:
            return annotated
        return bool(
            request
            and request.user.is_authenticated
            and discussion.reactions.filter(user=request.user).exists()
        )

    def validate_title(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 6:
            raise serializers.ValidationError('Discussion title must be at least 6 characters.')
        return value

    def validate_body(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 10:
            raise serializers.ValidationError('Discussion text must be at least 10 characters.')
        return value


class DiscussionReplySerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='author.username', read_only=True)
    author_display_name = serializers.SerializerMethodField()
    reaction_count = serializers.IntegerField(read_only=True)
    has_reacted = serializers.SerializerMethodField()

    class Meta:
        model = DiscussionReply
        fields = (
            'id',
            'discussion',
            'body',
            'author_username',
            'author_display_name',
            'reaction_count',
            'has_reacted',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'author_username',
            'author_display_name',
            'reaction_count',
            'has_reacted',
            'created_at',
            'updated_at',
        )

    def get_author_display_name(self, reply):
        return display_name(reply.author)

    def get_has_reacted(self, reply):
        request = self.context.get('request')
        annotated = getattr(reply, 'has_reacted', None)
        if annotated is not None:
            return annotated
        return bool(
            request
            and request.user.is_authenticated
            and reply.reactions.filter(user=request.user).exists()
        )

    def validate_body(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 2:
            raise serializers.ValidationError('Reply must contain at least 2 characters.')
        return value


class TutorialListSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source='get_category_display', read_only=True)
    author_username = serializers.CharField(source='author.username', read_only=True)
    author_display_name = serializers.SerializerMethodField()
    like_count = serializers.IntegerField(read_only=True)
    has_liked = serializers.SerializerMethodField()
    cover_url = serializers.SerializerMethodField()

    class Meta:
        model = Tutorial
        fields = (
            'id',
            'title',
            'description',
            'category',
            'category_label',
            'author_username',
            'author_display_name',
            'publication_status',
            'like_count',
            'has_liked',
            'cover_url',
            'created_at',
            'updated_at',
        )
        read_only_fields = fields

    def get_author_display_name(self, tutorial):
        return display_name(tutorial.author)

    def get_has_liked(self, tutorial):
        request = self.context.get('request')
        annotated = getattr(tutorial, 'has_liked', None)
        if annotated is not None:
            return annotated
        return bool(
            request
            and request.user.is_authenticated
            and tutorial.likes.filter(user=request.user).exists()
        )

    def get_cover_url(self, tutorial):
        if not tutorial.cover_image:
            return None
        from rest_framework.reverse import reverse

        return reverse(
            'engineering-tutorial-cover',
            kwargs={'pk': tutorial.pk},
            request=self.context.get('request'),
        )


class TutorialDetailSerializer(TutorialListSerializer):
    class Meta(TutorialListSerializer.Meta):
        fields = TutorialListSerializer.Meta.fields + ('content',)
        read_only_fields = fields


class TutorialWriteSerializer(serializers.ModelSerializer):
    category = serializers.ChoiceField(choices=TUTORIAL_CATEGORIES)

    class Meta:
        model = Tutorial
        fields = (
            'id',
            'title',
            'description',
            'category',
            'cover_image',
            'content',
            'publication_status',
        )
        read_only_fields = ('id',)

    def validate_title(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 6:
            raise serializers.ValidationError('Tutorial title must be at least 6 characters.')
        return value

    def validate_description(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 20:
            raise serializers.ValidationError(
                'Tutorial description must be at least 20 characters.'
            )
        return value

    def validate_content(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 20:
            raise serializers.ValidationError(
                'Tutorial content must be at least 20 characters.'
            )
        return value

    def validate_cover_image(self, uploaded_file):
        return validate_cover_image(uploaded_file)


class ContentReportSerializer(serializers.ModelSerializer):
    target_type = serializers.ChoiceField(
        choices=('discussion', 'reply', 'tutorial'),
        write_only=True,
    )
    target_id = serializers.IntegerField(min_value=1, write_only=True)

    class Meta:
        model = ContentReport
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
        model = {
            'discussion': Discussion,
            'reply': DiscussionReply,
            'tutorial': Tutorial,
        }[target_type]
        target = model.objects.filter(pk=target_id).first()
        if target is None:
            raise serializers.ValidationError(
                {'target_id': 'The reported content does not exist.'}
            )
        owner = target.author
        if owner.pk == self.context['request'].user.pk:
            raise serializers.ValidationError('You cannot report your own content.')
        if target_type == 'tutorial' and target.publication_status != 'published':
            raise serializers.ValidationError(
                {'target_id': 'Only published tutorials can be reported.'}
            )
        if ContentReport.objects.filter(
            reporter=self.context['request'].user,
            target_type=target_type,
            target_id=target_id,
        ).exists():
            raise serializers.ValidationError(
                'You have already reported this content.'
            )
        if target_type == 'discussion':
            from .permissions import can_access_group

            if not can_access_group(target.group, self.context['request'].user):
                raise serializers.ValidationError(
                    {'target_id': 'This discussion is not available to you.'}
                )
        if target_type == 'reply':
            from .permissions import can_access_group

            if not can_access_group(
                target.discussion.group,
                self.context['request'].user,
            ):
                raise serializers.ValidationError(
                    {'target_id': 'This reply is not available to you.'}
                )
        attrs['_target'] = target
        return attrs

    def create(self, validated_data):
        target = validated_data.pop('_target')
        target_type = validated_data.pop('target_type')
        validated_data.pop('target_id')
        snapshot = (
            target.title
            if target_type in {'discussion', 'tutorial'}
            else target.body
        )
        return ContentReport.objects.create(
            reporter=self.context['request'].user,
            target_type=target_type,
            target_id=target.pk,
            target_snapshot=snapshot[:1000],
            **validated_data,
        )
