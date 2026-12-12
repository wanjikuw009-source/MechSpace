import uuid

from django.conf import settings
from django.db import models


CAD_CATEGORIES = [
    ('mechanical_design', 'Mechanical Design'),
    ('machine_design', 'Machine Design'),
    ('manufacturing', 'Manufacturing'),
    ('engineering_materials', 'Engineering Materials'),
    ('thermodynamics', 'Thermodynamics'),
    ('fluid_mechanics', 'Fluid Mechanics'),
    ('mechanical_vibrations', 'Mechanical Vibrations'),
    ('cad_simulation', 'CAD & Simulation'),
    ('other', 'Other'),
]

CAD_FILE_FORMATS = [
    ('STL', 'STL'),
    ('GLB', 'GLB'),
    ('GLTF', 'glTF'),
    ('STEP', 'STEP'),
    ('STP', 'STP'),
]


def cad_model_upload_path(instance, filename):
    extension = filename.rsplit('.', 1)[-1].lower()
    return f'cad_library/{instance.owner_id}/{uuid.uuid4().hex}.{extension}'


class CADModel(models.Model):
    VISIBILITY_CHOICES = [
        ('private', 'Private'),
        ('public', 'Public'),
    ]

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='cad_models',
    )
    title = models.CharField(max_length=160)
    description = models.TextField(max_length=5000, blank=True)
    category = models.CharField(max_length=32, choices=CAD_CATEGORIES)
    tags = models.JSONField(default=list, blank=True)
    material = models.CharField(max_length=120, blank=True)
    units = models.CharField(max_length=32, blank=True)
    dimensions = models.CharField(max_length=200, blank=True)
    authoring_software = models.CharField(max_length=120, blank=True)
    file = models.FileField(upload_to=cad_model_upload_path)
    original_filename = models.CharField(max_length=255)
    file_format = models.CharField(max_length=4, choices=CAD_FILE_FORMATS)
    visibility = models.CharField(
        max_length=7,
        choices=VISIBILITY_CHOICES,
        default='private',
        db_index=True,
    )
    download_allowed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at', '-id')
        indexes = [
            models.Index(fields=('visibility', '-created_at')),
            models.Index(fields=('category', '-created_at')),
        ]

    def __str__(self):
        return self.title
