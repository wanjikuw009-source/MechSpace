import json
import struct
from pathlib import Path
from tempfile import TemporaryDirectory
from io import StringIO

from django.contrib.auth.models import User
from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import UserProfile
from .management.commands.import_demo_models import (
    DEMO_ACCOUNT_BIO,
    DEMO_ACCOUNT_DISPLAY_NAME,
    DEMO_ACCOUNT_HEADLINE,
    DEMO_ACCOUNT_USERNAME,
    DEMO_MODEL_SPECS,
)
from .models import CADModel


@override_settings(ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'])
class ImportDemoModelsCommandTests(TestCase):
    def setUp(self):
        self.source_directory = TemporaryDirectory()
        self.media_directory = TemporaryDirectory()
        self.addCleanup(self.source_directory.cleanup)
        self.addCleanup(self.media_directory.cleanup)
        self.source_path = Path(self.source_directory.name)
        self.media_settings = override_settings(MEDIA_ROOT=self.media_directory.name)
        self.media_settings.enable()
        self.addCleanup(self.media_settings.disable)
        self.stl_contents = self.make_stl()
        self.write_fixtures()

    @staticmethod
    def make_stl():
        header = b'MechSpace demo test STL'.ljust(80, b'\0')
        facet = struct.pack(
            '<12fH',
            0, 0, 1,
            0, 0, 0,
            1, 0, 0,
            0, 1, 1,
            0,
        )
        return header + struct.pack('<I', 1) + facet

    def write_fixtures(self):
        for stem, spec in DEMO_MODEL_SPECS.items():
            (self.source_path / f'{stem}.stl').write_bytes(self.stl_contents)
            metadata = {
                'title': spec['title'],
                'description': f'An educational {spec["tag"]} demonstration.',
                'category': spec['category'],
                'file_format': 'STL',
                'units': 'mm',
                'main_geometric_parameters': {'Example': '1 mm'},
                'educational_disclaimer': (
                    'Educational demonstration only; not a production-ready design.'
                ),
                'attribution': 'Original MechSpace demonstration design.',
            }
            (self.source_path / f'{stem}.json').write_text(
                json.dumps(metadata),
                encoding='utf-8',
            )

    def run_import(self, **options):
        output = StringIO()
        call_command(
            'import_demo_models',
            source_dir=str(self.source_path),
            stdout=output,
            **options,
        )
        return output.getvalue()

    def make_existing_model(self, **overrides):
        owner = User.objects.create_user(
            username='existing-model-owner',
            password='test-password',
        )
        data = {
            'owner': owner,
            'title': 'Existing CAD model',
            'description': 'Do not change this record.',
            'category': 'machine_design',
            'tags': ['existing'],
            'units': 'mm',
            'dimensions': '2 x 2 x 2 mm',
            'file': 'cad_library/existing.stl',
            'original_filename': 'existing.stl',
            'file_format': 'STL',
            'visibility': 'private',
            'download_allowed': False,
        }
        data.update(overrides)
        return CADModel.objects.create(**data)

    def test_default_dry_run_creates_no_account_records_or_files(self):
        output = self.run_import(publish=True, allow_download=True)

        self.assertIn('Dry run complete', output)
        self.assertIn('Would import: MechSpace Demonstration Mechanical Shaft', output)
        self.assertIn('Spur Gear is intentionally excluded', output)
        self.assertFalse(User.objects.filter(username=DEMO_ACCOUNT_USERNAME).exists())
        self.assertFalse(CADModel.objects.exists())
        self.assertEqual(list(Path(self.media_directory.name).rglob('*')), [])

    def test_commit_creates_public_downloadable_models_and_demo_profile(self):
        output = self.run_import(
            commit=True,
            publish=True,
            allow_download=True,
        )
        owner = User.objects.get(username=DEMO_ACCOUNT_USERNAME)
        profile = UserProfile.objects.get(user=owner)
        models = list(CADModel.objects.filter(owner=owner).order_by('title'))

        self.assertIn('Imported 5 demonstration model(s)', output)
        self.assertTrue(owner.is_active)
        self.assertFalse(owner.has_usable_password())
        self.assertEqual(profile.account_type, 'engineer')
        self.assertEqual(profile.display_name, DEMO_ACCOUNT_DISPLAY_NAME)
        self.assertEqual(profile.headline, DEMO_ACCOUNT_HEADLINE)
        self.assertEqual(profile.bio, DEMO_ACCOUNT_BIO)
        self.assertEqual(len(models), 5)

        for model in models:
            spec = next(
                value for value in DEMO_MODEL_SPECS.values()
                if value['title'] == model.title
            )
            self.assertEqual(model.owner, owner)
            self.assertEqual(model.category, spec['category'])
            self.assertEqual(model.visibility, 'public')
            self.assertTrue(model.download_allowed)
            self.assertEqual(model.file_format, 'STL')
            self.assertEqual(model.units, 'mm')
            self.assertEqual(model.dimensions, '1 x 1 x 1 mm')
            self.assertEqual(model.material, '')
            self.assertEqual(model.authoring_software, '')
            self.assertIn('Educational demonstration only', model.description)
            self.assertIn('Original MechSpace demonstration design', model.description)
            self.assertIn('demonstration', model.tags)
            self.assertTrue(model.file.name.startswith(f'cad_library/{owner.pk}/'))

    def test_repeated_commit_is_idempotent_and_does_not_overwrite_permissions(self):
        self.run_import(commit=True, publish=True, allow_download=True)
        owner = User.objects.get(username=DEMO_ACCOUNT_USERNAME)
        ids_before = list(
            CADModel.objects.filter(owner=owner)
            .order_by('id')
            .values_list('id', flat=True)
        )
        first_model = CADModel.objects.filter(owner=owner).first()
        first_model.download_allowed = False
        first_model.save(update_fields=['download_allowed'])

        output = self.run_import(commit=True, publish=True, allow_download=True)

        self.assertIn('No changes required', output)
        self.assertEqual(User.objects.filter(username=DEMO_ACCOUNT_USERNAME).count(), 1)
        self.assertEqual(CADModel.objects.filter(owner=owner).count(), 5)
        self.assertEqual(
            list(
                CADModel.objects.filter(owner=owner)
                .order_by('id')
                .values_list('id', flat=True)
            ),
            ids_before,
        )
        first_model.refresh_from_db()
        self.assertFalse(first_model.download_allowed)

    def test_public_browsing_profile_downloads_and_owner_permissions(self):
        self.run_import(commit=True, publish=True, allow_download=True)
        owner = User.objects.get(username=DEMO_ACCOUNT_USERNAME)
        anonymous = APIClient()

        listing = anonymous.get('/api/cad-models/')
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data['count'], 5)
        self.assertTrue(all(item['visibility'] == 'public' for item in listing.data['results']))
        self.assertTrue(all(item['download_url'] for item in listing.data['results']))
        self.assertTrue(all('file' not in item for item in listing.data['results']))

        detail = listing.data['results'][0]
        profile = anonymous.get('/api/engineers/mechspace-demo/')
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(profile.data['display_name'], DEMO_ACCOUNT_DISPLAY_NAME)
        self.assertEqual(detail['owner_username'], DEMO_ACCOUNT_USERNAME)

        download = anonymous.get(
            f'/api/cad-models/{detail["id"]}/download/'
        )
        self.assertEqual(download.status_code, 200)
        self.assertEqual(
            b''.join(download.streaming_content),
            self.stl_contents,
        )
        download.close()

        owner_client = APIClient()
        owner_client.force_authenticate(user=owner)
        other_user = User.objects.create_user(
            username='another-member',
            password='test-password',
        )
        other_client = APIClient()
        other_client.force_authenticate(user=other_user)
        model_url = f'/api/cad-models/{detail["id"]}/'
        self.assertEqual(
            owner_client.patch(model_url, {'description': 'Owner update'}).status_code,
            200,
        )
        self.assertEqual(
            other_client.patch(model_url, {'title': 'Unauthorized'}).status_code,
            403,
        )
        self.assertEqual(other_client.delete(model_url).status_code, 403)

    def test_title_collision_does_not_modify_or_reassign_existing_model(self):
        spec = next(iter(DEMO_MODEL_SPECS.values()))
        existing = self.make_existing_model(
            title=spec['title'],
            original_filename='different-file.stl',
            visibility='public',
            download_allowed=True,
        )

        with self.assertRaisesMessage(CommandError, 'already uses this title or filename'):
            self.run_import(commit=True, publish=True, allow_download=True)

        existing.refresh_from_db()
        self.assertEqual(existing.owner.username, 'existing-model-owner')
        self.assertEqual(existing.original_filename, 'different-file.stl')
        self.assertTrue(existing.download_allowed)
        self.assertFalse(User.objects.filter(username=DEMO_ACCOUNT_USERNAME).exists())
        self.assertEqual(CADModel.objects.count(), 1)

    def test_filename_collision_does_not_modify_or_reassign_existing_model(self):
        stem = next(iter(DEMO_MODEL_SPECS))
        existing = self.make_existing_model(
            title='Unrelated existing model',
            original_filename=f'{stem}.stl',
        )

        with self.assertRaisesMessage(CommandError, 'already uses this title or filename'):
            self.run_import(commit=True, publish=True, allow_download=True)

        existing.refresh_from_db()
        self.assertEqual(existing.title, 'Unrelated existing model')
        self.assertEqual(existing.owner.username, 'existing-model-owner')
        self.assertEqual(CADModel.objects.count(), 1)
        self.assertFalse(User.objects.filter(username=DEMO_ACCOUNT_USERNAME).exists())

    def test_existing_spur_gear_record_is_not_touched(self):
        spur = self.make_existing_model(
            title='MechSpace Demonstration Spur Gear',
            description='Existing spur gear description.',
            original_filename='mechspace-demonstration-spur-gear.stl',
            visibility='public',
            download_allowed=False,
        )
        original_values = (
            spur.owner_id,
            spur.title,
            spur.description,
            spur.visibility,
            spur.download_allowed,
            spur.original_filename,
        )

        self.run_import(commit=True, publish=True, allow_download=True)

        spur.refresh_from_db()
        self.assertEqual(
            (
                spur.owner_id,
                spur.title,
                spur.description,
                spur.visibility,
                spur.download_allowed,
                spur.original_filename,
            ),
            original_values,
        )
        self.assertEqual(CADModel.objects.filter(title=spur.title).count(), 1)

    def test_conflicting_existing_demo_username_is_never_reused(self):
        user = User.objects.create_user(
            username=DEMO_ACCOUNT_USERNAME,
            password='existing-account-password',
        )

        with self.assertRaisesMessage(CommandError, 'refusing to reuse it'):
            self.run_import(dry_run=True)

        self.assertTrue(user.check_password('existing-account-password'))
        self.assertFalse(UserProfile.objects.filter(user=user).exists())
        self.assertFalse(CADModel.objects.exists())

