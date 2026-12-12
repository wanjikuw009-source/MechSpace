from django import forms
from django.contrib import admin
from rest_framework.exceptions import ValidationError as DRFValidationError

from .file_validation import validate_cad_upload
from .models import CADModel


class CADModelAdminForm(forms.ModelForm):
    replacement_file = forms.FileField(label='CAD file', required=False)

    class Meta:
        model = CADModel
        exclude = (
            'file',
            'original_filename',
            'file_format',
            'created_at',
            'updated_at',
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance._state.adding:
            self.fields['replacement_file'].required = True

    def clean_replacement_file(self):
        uploaded_file = self.cleaned_data.get('replacement_file')
        if uploaded_file is None:
            if self.instance._state.adding:
                raise forms.ValidationError('A CAD file is required.')
            return None
        try:
            self._validated_file_format = validate_cad_upload(uploaded_file)
        except DRFValidationError as error:
            raise forms.ValidationError(error.detail) from error
        return uploaded_file

    def save(self, commit=True):
        instance = super().save(commit=False)
        uploaded_file = self.cleaned_data.get('replacement_file')
        if uploaded_file is not None:
            instance.file = uploaded_file
            instance.original_filename = uploaded_file.name
            instance.file_format = self._validated_file_format
        if commit:
            instance.save()
            self.save_m2m()
        return instance


@admin.register(CADModel)
class CADModelAdmin(admin.ModelAdmin):
    form = CADModelAdminForm
    list_display = (
        'title',
        'owner',
        'category',
        'file_format',
        'visibility',
        'download_allowed',
        'created_at',
    )
    list_filter = ('visibility', 'download_allowed', 'category', 'file_format')
    search_fields = ('title', 'description', 'owner__username', 'original_filename')
    readonly_fields = (
        'file_summary',
        'original_filename',
        'file_format',
        'created_at',
        'updated_at',
    )
    exclude = ('file',)

    @admin.display(description='Current file')
    def file_summary(self, model):
        if not model.file:
            return 'No file uploaded yet'
        return f'{model.original_filename} ({model.file_format}, {model.file.size} bytes)'

    def get_queryset(self, request):
        return super().get_queryset(request).filter(owner=request.user)

    def has_view_permission(self, request, obj=None):
        if obj is not None and obj.owner_id != request.user.pk:
            return False
        return super().has_view_permission(request, obj)

    def has_change_permission(self, request, obj=None):
        if obj is not None and obj.owner_id != request.user.pk:
            return False
        return super().has_change_permission(request, obj)

    def has_delete_permission(self, request, obj=None):
        if obj is not None and obj.owner_id != request.user.pk:
            return False
        return super().has_delete_permission(request, obj)

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == 'owner':
            kwargs['queryset'] = db_field.remote_field.model.objects.filter(
                pk=request.user.pk,
            )
        return super().formfield_for_foreignkey(db_field, request, **kwargs)

    def save_model(self, request, obj, form, change):
        if not change:
            obj.owner = request.user
        super().save_model(request, obj, form, change)
