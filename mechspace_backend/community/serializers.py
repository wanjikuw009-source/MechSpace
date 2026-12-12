import re

from django.utils.html import strip_tags
from rest_framework import serializers

from accounts.models import UserProfile

from .models import Answer, QUESTION_CATEGORIES, Question, QuestionReport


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

    if profile and profile.display_name.strip():
        return profile.display_name.strip()
    return user.username


class QuestionWriteSerializer(serializers.ModelSerializer):
    title = serializers.CharField(min_length=8, max_length=180)
    description = serializers.CharField(min_length=10, max_length=10000)
    category = serializers.ChoiceField(choices=QUESTION_CATEGORIES)
    tags = serializers.ListField(
        child=serializers.CharField(max_length=30, allow_blank=False),
        required=False,
        max_length=10,
    )

    class Meta:
        model = Question
        fields = ('id', 'title', 'description', 'category', 'tags')
        read_only_fields = ('id',)

    def validate_title(self, value):
        return validate_plain_text(value)

    def validate_description(self, value):
        return validate_plain_text(value)

    def validate_tags(self, values):
        normalized = [value.strip() for value in values]
        if any(not value for value in normalized):
            raise serializers.ValidationError('Tags cannot be empty.')
        if len({value.casefold() for value in normalized}) != len(normalized):
            raise serializers.ValidationError('Tags must be unique.')
        return normalized


class AnswerWriteSerializer(serializers.ModelSerializer):
    question = serializers.PrimaryKeyRelatedField(
        queryset=Question.objects.all(),
    )
    body = serializers.CharField(min_length=2, max_length=8000)

    class Meta:
        model = Answer
        fields = ('id', 'question', 'body')
        read_only_fields = ('id',)

    def validate_body(self, value):
        return validate_plain_text(value)


class AnswerUpdateSerializer(serializers.ModelSerializer):
    body = serializers.CharField(min_length=2, max_length=8000)

    class Meta:
        model = Answer
        fields = ('body',)

    def validate_body(self, value):
        return validate_plain_text(value)


class AnswerReadSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='author.username', read_only=True)
    author_display_name = serializers.SerializerMethodField()
    is_accepted = serializers.SerializerMethodField()

    class Meta:
        model = Answer
        fields = (
            'id',
            'question',
            'body',
            'author_username',
            'author_display_name',
            'is_accepted',
            'created_at',
            'updated_at',
        )
        read_only_fields = fields

    def get_author_display_name(self, obj):
        return public_display_name(obj.author)

    def get_is_accepted(self, obj):
        return obj.question.accepted_answer_id == obj.id


class QuestionReadSerializer(serializers.ModelSerializer):
    author_username = serializers.CharField(source='author.username', read_only=True)
    author_display_name = serializers.SerializerMethodField()
    category_label = serializers.CharField(source='get_category_display', read_only=True)
    answer_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Question
        fields = (
            'id',
            'title',
            'description',
            'category',
            'category_label',
            'tags',
            'author_username',
            'author_display_name',
            'created_at',
            'updated_at',
            'answer_count',
            'view_count',
            'accepted_answer',
        )
        read_only_fields = fields

    def get_author_display_name(self, obj):
        return public_display_name(obj.author)


class QuestionDetailSerializer(QuestionReadSerializer):
    answers = AnswerReadSerializer(many=True, read_only=True)

    class Meta(QuestionReadSerializer.Meta):
        fields = QuestionReadSerializer.Meta.fields + ('answers',)


class QuestionReportSerializer(serializers.ModelSerializer):
    target_type = serializers.ChoiceField(choices=('question', 'answer'), write_only=True)
    target_id = serializers.IntegerField(min_value=1, write_only=True)

    class Meta:
        model = QuestionReport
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
        if target_type == 'question':
            target = Question.objects.filter(pk=target_id).select_related('author').first()
        else:
            target = Answer.objects.filter(pk=target_id).select_related(
                'author', 'question',
            ).first()

        if target is None:
            raise serializers.ValidationError({'target_id': 'The reported content does not exist.'})
        if target.author_id == self.context['request'].user.id:
            raise serializers.ValidationError('You cannot report your own content.')
        attrs['_target'] = target
        return attrs

    def create(self, validated_data):
        target = validated_data.pop('_target')
        target_type = validated_data.pop('target_type')
        validated_data.pop('target_id')
        validated_data['target_type'] = target_type
        validated_data['target_id'] = target.pk
        validated_data['target_snapshot'] = (
            target.title if target_type == 'question' else target.body[:1000]
        )
        if target_type == 'question':
            validated_data['question'] = target
        else:
            validated_data['answer'] = target
        return QuestionReport.objects.create(
            reporter=self.context['request'].user,
            **validated_data,
        )
