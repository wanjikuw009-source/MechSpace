import hashlib
import json
import math
import struct
from pathlib import Path

from accounts.constants import DEMO_ACCOUNT_USERNAME
from accounts.models import UserProfile
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError, transaction
from rest_framework.exceptions import ValidationError as SerializerValidationError

from cad_library.file_validation import validate_cad_upload
from cad_library.models import CAD_CATEGORIES, CADModel
from cad_library.serializers import validate_plain_text


DEMO_ACCOUNT_DISPLAY_NAME = 'MechSpace Demonstrations'
DEMO_ACCOUNT_HEADLINE = 'Official MechSpace demonstration account'
DEMO_ACCOUNT_BIO = (
    'Official MechSpace demonstration account used to share original '
    'educational CAD models in the MechSpace CAD Model Library. '
    'This is not a personal member account.'
)

DEMO_MODEL_SPECS = {
    'mechspace-demonstration-mechanical-shaft': {
        'title': 'MechSpace Demonstration Mechanical Shaft',
        'category': 'machine_design',
        'tag': 'mechanical shaft',
    },
    'mechspace-demonstration-ball-bearing': {
        'title': 'MechSpace Demonstration Ball Bearing',
        'category': 'machine_design',
        'tag': 'ball bearing',
    },
    'mechspace-demonstration-grooved-pulley': {
        'title': 'MechSpace Demonstration Grooved Pulley',
        'category': 'machine_design',
        'tag': 'grooved pulley',
    },
    'mechspace-demonstration-helical-compression-spring': {
        'title': 'MechSpace Demonstration Helical Compression Spring',
        'category': 'mechanical_design',
        'tag': 'compression spring',
    },
    'mechspace-demonstration-flange-coupling': {
        'title': 'MechSpace Demonstration Flange Coupling',
        'category': 'machine_design',
        'tag': 'flange coupling',
    },
}


def _format_dimension(value):
    return f'{value:.3f}'.rstrip('0').rstrip('.')


def _measure_stl_dimensions(contents, units):
    if len(contents) < 84:
        raise CommandError('The binary STL is incomplete.')

    triangle_count = struct.unpack_from('<I', contents, 80)[0]
    if triangle_count == 0 or len(contents) != 84 + triangle_count * 50:
        raise CommandError('The binary STL has an invalid triangle count or length.')

    minimum = [math.inf, math.inf, math.inf]
    maximum = [-math.inf, -math.inf, -math.inf]
    for triangle_index in range(triangle_count):
        record_start = 84 + triangle_index * 50 + 12
        for vertex_index in range(3):
            point = struct.unpack_from(
                '<fff',
                contents,
                record_start + vertex_index * 12,
            )
            if not all(math.isfinite(value) for value in point):
                raise CommandError('The STL contains a non-finite vertex.')
            for axis, value in enumerate(point):
                minimum[axis] = min(minimum[axis], value)
                maximum[axis] = max(maximum[axis], value)

    dimensions = [
        _format_dimension(maximum[axis] - minimum[axis])
        for axis in range(3)
    ]
    return f' x '.join(dimensions) + f' {units}'


class Command(BaseCommand):
    help = 'Import the five approved MechSpace CAD demonstration models.'

    def add_arguments(self, parser):
        mode = parser.add_mutually_exclusive_group()
        mode.add_argument(
            '--dry-run',
            action='store_true',
            help='Validate and report the import plan without writing anything (default).',
        )
        mode.add_argument(
            '--commit',
            action='store_true',
            help='Create the demo account and import models that are not already present.',
        )
        parser.add_argument(
            '--source-dir',
            default=str(Path(settings.BASE_DIR).parent / 'demo-models'),
            help='Directory containing the five STL files and matching JSON sidecars.',
        )
        parser.add_argument(
            '--publish',
            action='store_true',
            help='Publish imported models. Without this option, imports remain private.',
        )
        parser.add_argument(
            '--allow-download',
            action='store_true',
            help='Allow public downloads, which is also required for public 3D previews.',
        )

    def handle(self, *args, **options):
        if options['allow_download'] and not options['publish']:
            raise CommandError('--allow-download requires --publish.')

        source_dir = Path(options['source_dir']).resolve()
        if not source_dir.is_dir():
            raise CommandError(f'Demo model directory does not exist: {source_dir}')

        demo_user = self._get_existing_demo_account()
        prepared = [
            self._prepare_model(source_dir, stem, spec)
            for stem, spec in DEMO_MODEL_SPECS.items()
        ]
        for item in prepared:
            item['existing'] = self._find_existing_record(item, demo_user)

        new_models = [item for item in prepared if item['existing'] is None]
        is_dry_run = not options['commit']
        visibility = 'public' if options['publish'] else 'private'
        download_allowed = bool(options['allow_download'])

        self.stdout.write('Spur Gear is intentionally excluded from this import.')
        for item in prepared:
            existing = item['existing']
            if existing is not None:
                self.stdout.write(
                    f'SKIP existing model id={existing.pk}: {item["title"]}'
                )
                continue
            action = 'Would import' if is_dry_run else 'Importing'
            self.stdout.write(
                f'{action}: {item["title"]} '
                f'(owner={DEMO_ACCOUNT_USERNAME}, visibility={visibility}, '
                f'download_allowed={download_allowed})'
            )

        if is_dry_run:
            self.stdout.write(
                self.style.WARNING(
                    'Dry run complete; no account, database rows, or files were created.'
                )
            )
            return

        if not new_models:
            self.stdout.write(self.style.SUCCESS('No changes required; all five models already exist.'))
            return

        stored_files = []
        created_models = []
        try:
            with transaction.atomic():
                demo_user = demo_user or self._create_demo_account()
                for item in new_models:
                    model = CADModel(
                        owner=demo_user,
                        title=item['title'],
                        description=item['description'],
                        category=item['category'],
                        tags=item['tags'],
                        material=item['material'],
                        units=item['units'],
                        dimensions=item['dimensions'],
                        authoring_software=item['authoring_software'],
                        original_filename=item['filename'],
                        file_format=item['file_format'],
                        visibility=visibility,
                        download_allowed=download_allowed,
                    )
                    model.file.save(
                        item['filename'],
                        ContentFile(item['contents']),
                        save=False,
                    )
                    stored_files.append((model.file.storage, model.file.name))
                    model.save()
                    created_models.append(model)
        except (DatabaseError, OSError, ValueError) as error:
            cleanup_errors = []
            for storage, name in stored_files:
                try:
                    storage.delete(name)
                except OSError as cleanup_error:
                    cleanup_errors.append(f'{name}: {cleanup_error}')
            if cleanup_errors:
                raise CommandError(
                    f'Import failed and stored-file cleanup was incomplete: '
                    f'{"; ".join(cleanup_errors)}'
                ) from error
            raise

        for model in created_models:
            self.stdout.write(
                self.style.SUCCESS(
                    f'Created CADModel id={model.pk}: {model.title}'
                )
            )
        self.stdout.write(
            self.style.SUCCESS(
                f'Imported {len(created_models)} demonstration model(s).'
            )
        )

    def _get_existing_demo_account(self):
        User = get_user_model()
        users = list(
            User.objects.filter(
                username__iexact=DEMO_ACCOUNT_USERNAME,
            )[:2]
        )
        if not users:
            return None
        if len(users) != 1:
            raise CommandError(
                'Multiple accounts match the reserved demonstration username.'
            )

        user = users[0]
        try:
            profile = user.profile
        except UserProfile.DoesNotExist as error:
            raise CommandError(
                'The reserved demonstration username is already used by an '
                'account without the approved demo profile; refusing to reuse it.'
            ) from error

        if (
            user.username != DEMO_ACCOUNT_USERNAME
            or not user.is_active
            or user.has_usable_password()
            or profile.account_type != 'engineer'
            or profile.display_name != DEMO_ACCOUNT_DISPLAY_NAME
            or profile.headline != DEMO_ACCOUNT_HEADLINE
            or profile.bio != DEMO_ACCOUNT_BIO
        ):
            raise CommandError(
                'The reserved demonstration username is already used by a '
                'different account; refusing to modify or reuse it.'
            )
        return user

    def _create_demo_account(self):
        User = get_user_model()
        user = User.objects.create_user(
            username=DEMO_ACCOUNT_USERNAME,
            password=None,
            first_name='MechSpace',
            last_name='Demonstrations',
        )
        user.set_unusable_password()
        user.save(update_fields=['password'])
        UserProfile.objects.create(
            user=user,
            account_type='engineer',
            display_name=DEMO_ACCOUNT_DISPLAY_NAME,
            headline=DEMO_ACCOUNT_HEADLINE,
            bio=DEMO_ACCOUNT_BIO,
        )
        return user

    def _prepare_model(self, source_dir, stem, spec):
        stl_path = source_dir / f'{stem}.stl'
        metadata_path = source_dir / f'{stem}.json'
        if not stl_path.is_file() or not metadata_path.is_file():
            raise CommandError(
                f'Missing STL or JSON sidecar for {stem} in {source_dir}.'
            )
        try:
            metadata = json.loads(metadata_path.read_text(encoding='utf-8'))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
            raise CommandError(f'Could not read sidecar {metadata_path}: {error}') from error
        if not isinstance(metadata, dict):
            raise CommandError(f'Sidecar must contain a JSON object: {metadata_path}')

        title = metadata.get('title')
        description = metadata.get('description')
        category = metadata.get('category')
        units = metadata.get('units')
        if title != spec['title']:
            raise CommandError(f'Unexpected model title in {metadata_path}.')
        if category != spec['category'] or category not in {
            value for value, _label in CAD_CATEGORIES
        }:
            raise CommandError(f'Unexpected or unsupported category in {metadata_path}.')
        if not isinstance(units, str) or not units.strip() or len(units) > 32:
            raise CommandError(f'Missing or invalid units in {metadata_path}.')
        if not isinstance(description, str) or not description.strip():
            raise CommandError(f'Missing model description in {metadata_path}.')

        contents = stl_path.read_bytes()
        upload = SimpleUploadedFile(
            stl_path.name,
            contents,
            content_type='application/octet-stream',
        )
        try:
            file_format = validate_cad_upload(upload)
        except SerializerValidationError as error:
            raise CommandError(
                f'Upload validation failed for {stl_path.name}: {error.detail}'
            ) from error
        if file_format != 'STL' or metadata.get('file_format') != file_format:
            raise CommandError(f'Unexpected CAD file format for {stl_path.name}.')

        educational_disclaimer = metadata.get('educational_disclaimer')
        attribution = metadata.get('attribution')
        if not isinstance(educational_disclaimer, str) or not educational_disclaimer.strip():
            raise CommandError(f'Missing educational disclaimer in {metadata_path}.')
        if not isinstance(attribution, str) or not attribution.strip():
            raise CommandError(f'Missing original-design attribution in {metadata_path}.')

        material = self._metadata_text(metadata, 'material', 120, metadata_path)
        authoring_software = self._metadata_text(
            metadata,
            'authoring_software',
            120,
            metadata_path,
        )
        full_description = description.strip()
        for additional_text in (educational_disclaimer.strip(), attribution.strip()):
            if additional_text.casefold() not in full_description.casefold():
                full_description = f'{full_description}\n\n{additional_text}'
        try:
            title = validate_plain_text(title.strip())
            units = validate_plain_text(units.strip())
            full_description = validate_plain_text(full_description)
        except SerializerValidationError as error:
            raise CommandError(
                f'Model metadata contains unsupported markup: {metadata_path}'
            ) from error
        if len(title) < 3 or len(title) > 160 or len(full_description) > 5000:
            raise CommandError(f'Model text exceeds CADModel field limits: {metadata_path}.')

        dimensions = _measure_stl_dimensions(contents, units.strip())
        tags = ['demonstration', 'educational', spec['tag']]
        return {
            'title': title,
            'description': full_description,
            'category': category,
            'tags': tags,
            'material': material,
            'units': units,
            'dimensions': dimensions,
            'authoring_software': authoring_software,
            'filename': stl_path.name,
            'file_format': file_format,
            'contents': contents,
            'sha256': hashlib.sha256(contents).hexdigest(),
        }

    @staticmethod
    def _metadata_text(metadata, field, max_length, metadata_path):
        value = metadata.get(field, '')
        if not isinstance(value, str) or len(value) > max_length:
            raise CommandError(
                f'Missing or invalid {field.replace("_", " ")} in {metadata_path}.'
            )
        try:
            return validate_plain_text(value.strip())
        except SerializerValidationError as error:
            raise CommandError(
                f'Unsupported markup in {field.replace("_", " ")}: {metadata_path}'
            ) from error

    def _find_existing_record(self, item, demo_user):
        matches = {}
        for model in CADModel.objects.filter(title__iexact=item['title']):
            matches[model.pk] = model
        for model in CADModel.objects.filter(
            original_filename__iexact=item['filename'],
        ):
            matches[model.pk] = model

        if not matches:
            return None
        if len(matches) != 1 or demo_user is None:
            raise CommandError(
                f'A CAD model already uses this title or filename: {item["title"]}. '
                'No existing record will be changed.'
            )

        existing = next(iter(matches.values()))
        if (
            existing.owner_id != demo_user.pk
            or existing.title != item['title']
            or existing.original_filename != item['filename']
        ):
            raise CommandError(
                f'A CAD model already uses this title or filename: {item["title"]}. '
                'No existing record will be changed.'
            )
        try:
            with existing.file.open('rb') as stored_file:
                existing_hash = hashlib.sha256(stored_file.read()).hexdigest()
        except OSError as error:
            raise CommandError(
                f'Could not verify existing model file for {item["title"]}: {error}'
            ) from error
        if existing_hash != item['sha256']:
            raise CommandError(
                f'Existing model file differs from the source for {item["title"]}; '
                'refusing to overwrite it.'
            )
        return existing
