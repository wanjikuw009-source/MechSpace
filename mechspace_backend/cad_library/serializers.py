import os
import re

from django.utils.html import strip_tags
from rest_framework import serializers

from .file_validation import validate_cad_upload
from .models import CAD_CATEGORIES, CADModel


HTML_TAG_PATTERN = re.compile(r'</?[a-zA-Z][^>]*>')


def validate_plain_text(value):
    if HTML_TAG_PATTERN.search(value) or strip_tags(value) != value:
        raise serializers.ValidationError(
            'HTML markup is not allowed. Enter plain text instead.'
        )
    return value


class CADModelSerializer(serializers.ModelSerializer):
    owner_username = serializers.CharField(source='owner.username', read_only=True)
    category_label = serializers.CharField(source='get_category_display', read_only=True)
    download_url = serializers.SerializerMethodField()
    file = serializers.FileField(write_only=True, required=False)

    class Meta:
        model = CADModel
        fields = (
            'id',
            'owner_username',
            'title',
            'description',
            'category',
            'category_label',
            'tags',
            'material',
            'units',
            'dimensions',
            'authoring_software',
            'file',
            'original_filename',
            'file_format',
            'visibility',
            'download_allowed',
            'download_url',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'owner_username',
            'category_label',
            'original_filename',
            'file_format',
            'download_url',
            'created_at',
            'updated_at',
        )

    def validate_title(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 3:
            raise serializers.ValidationError('Title must be at least 3 characters.')
        return value

    def validate_description(self, value):
        return validate_plain_text(value)

    def validate_material(self, value):
        return validate_plain_text(value)

    def validate_units(self, value):
        return validate_plain_text(value)

    def validate_dimensions(self, value):
        return validate_plain_text(value)

    def validate_authoring_software(self, value):
        return validate_plain_text(value)

    def validate_tags(self, value):
        if not isinstance(value, list) or len(value) > 20:
            raise serializers.ValidationError('Provide a list of no more than 20 tags.')
        cleaned = []
        for tag in value:
            if not isinstance(tag, str):
                raise serializers.ValidationError('Each tag must be text.')
            tag = validate_plain_text(tag).strip()
            if not tag or len(tag) > 40:
                raise serializers.ValidationError(
                    'Each tag must contain between 1 and 40 characters.'
                )
            cleaned.append(tag)
        return cleaned

    def validate_file(self, uploaded_file):
        self._validated_file_format = validate_cad_upload(uploaded_file)
        return uploaded_file

    def validate(self, attrs):
        if self.instance is None and 'file' not in attrs:
            raise serializers.ValidationError({'file': 'A CAD file is required.'})
        return attrs

    def create(self, validated_data):
        uploaded_file = validated_data.pop('file')
        validated_data['file_format'] = self._validated_file_format
        validated_data['original_filename'] = os.path.basename(
            uploaded_file.name.replace('\\', '/')
        )
        return CADModel.objects.create(file=uploaded_file, **validated_data)

    def update(self, instance, validated_data):
        uploaded_file = validated_data.pop('file', None)
        if uploaded_file is not None:
            validated_data['file_format'] = self._validated_file_format
            validated_data['original_filename'] = os.path.basename(
                uploaded_file.name.replace('\\', '/')
            )
            instance.file = uploaded_file
        return super().update(instance, validated_data)

    def get_download_url(self, instance):
        if not instance.visibility == 'public' or not instance.download_allowed:
            request = self.context.get('request')
            if not (
                request
                and request.user.is_authenticated
                and request.user.pk == instance.owner_id
            ):
                return None

        from rest_framework.reverse import reverse

        return reverse(
            'cad-model-download',
            kwargs={'pk': instance.pk},
            request=self.context.get('request'),
        )
