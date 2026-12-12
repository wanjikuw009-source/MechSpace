import json
import struct
from tempfile import TemporaryDirectory

from django.contrib.auth.models import User
from django.contrib import admin
from django.test import RequestFactory
from django.test import override_settings
from rest_framework.exceptions import ValidationError as SerializerValidationError
from rest_framework.test import APIClient, APITestCase

from .admin import CADModelAdmin, CADModelAdminForm
from .file_validation import MAX_CAD_FILE_SIZE, validate_cad_upload, validate_filename
from .models import CADModel


@override_settings(ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'])
class CADLibraryAPITests(APITestCase):
    def setUp(self):
        self.media_directory = TemporaryDirectory()
        media_settings = override_settings(MEDIA_ROOT=self.media_directory.name)
        media_settings.enable()
        self.addCleanup(media_settings.disable)
        self.addCleanup(self.media_directory.cleanup)

        self.owner = User.objects.create_user(
            username='cad-owner',
            email='owner@example.invalid',
            password='test-password',
        )
        self.other = User.objects.create_user(
            username='cad-other',
            email='other@example.invalid',
            password='test-password',
        )
        self.owner_client = APIClient()
        self.owner_client.force_authenticate(user=self.owner)
        self.other_client = APIClient()
        self.other_client.force_authenticate(user=self.other)

    @staticmethod
    def valid_file(extension='.stl', content_type=None, name=None):
        if extension == '.stl':
            contents = b'solid test\nfacet normal 0 0 1\nendsolid test\n'
            default_type = 'model/stl'
        elif extension == '.glb':
            document = json.dumps({'asset': {'version': '2.0'}}).encode('utf-8')
            padding = b' ' * ((4 - len(document) % 4) % 4)
            chunk = document + padding
            contents = (
                struct.pack('<4sII', b'glTF', 2, 20 + len(chunk))
                + struct.pack('<II', len(chunk), 0x4E4F534A)
                + chunk
            )
            default_type = 'model/gltf-binary'
        elif extension == '.gltf':
            contents = json.dumps({
                'asset': {'version': '2.0'},
                'buffers': [{'uri': 'data:application/octet-stream;base64,AA==', 'byteLength': 1}],
            }).encode('utf-8')
            default_type = 'model/gltf+json'
        elif extension in {'.step', '.stp'}:
            contents = b'ISO-10303-21;\nHEADER;\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;'
            default_type = 'application/step'
        else:
            contents = b'not a CAD file'
            default_type = 'application/octet-stream'
        from django.core.files.uploadedfile import SimpleUploadedFile

        return SimpleUploadedFile(
            name or f'engineering-model{extension}',
            contents,
            content_type=content_type or default_type,
        )

    def create_model(self, client=None, **extra_data):
        client = client or self.owner_client
        data = {
            'title': 'Compact bearing housing',
            'description': 'A parametric housing model for a small bearing.',
            'category': 'machine_design',
            'tags': json.dumps(['bearing', 'housing']),
            'material': 'Aluminium',
            'units': 'mm',
            'dimensions': '80 x 60 x 35',
            'authoring_software': 'FreeCAD',
            'file': self.valid_file(),
        }
        data.update(extra_data)
        response = client.post('/api/cad-models/', data, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        return response, CADModel.objects.get(pk=response.data['id'])

    def test_owner_can_upload_and_model_starts_private_and_download_disabled(self):
        response, model = self.create_model()

        self.assertEqual(model.owner, self.owner)
        self.assertEqual(model.visibility, 'private')
        self.assertFalse(model.download_allowed)
        self.assertEqual(model.file_format, 'STL')
        self.assertEqual(response.data['original_filename'], 'engineering-model.stl')
        self.assertNotIn('file', response.data)
        self.assertTrue(response.data['download_url'].endswith('/download/'))

    def test_anonymous_browsing_exposes_published_metadata_only(self):
        _, private_model = self.create_model()
        _, public_model = self.create_model(
            title='Published impeller',
            visibility='public',
            download_allowed=True,
        )

        listing = self.client.get('/api/cad-models/')
        public_detail = self.client.get(f'/api/cad-models/{public_model.pk}/')
        private_detail = self.client.get(f'/api/cad-models/{private_model.pk}/')

        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data['count'], 1)
        self.assertEqual(listing.data['results'][0]['id'], public_model.pk)
        self.assertEqual(public_detail.status_code, 200)
        self.assertEqual(public_detail.data['owner_username'], self.owner.username)
        self.assertNotIn('email', public_detail.data)
        self.assertNotIn('file', public_detail.data)
        self.assertNotIn('private_media', str(public_detail.data))
        self.assertEqual(private_detail.status_code, 404)

    def test_owner_can_publish_and_change_download_permission_but_other_users_cannot_write(self):
        _, model = self.create_model()
        url = f'/api/cad-models/{model.pk}/'

        published = self.owner_client.patch(
            url,
            {'visibility': 'public', 'download_allowed': True},
            format='json',
        )
        denied_update = self.other_client.patch(
            url,
            {'title': 'Changed by another user'},
            format='json',
        )
        denied_delete = self.other_client.delete(url)

        self.assertEqual(published.status_code, 200, published.data)
        self.assertEqual(denied_update.status_code, 403)
        self.assertEqual(denied_delete.status_code, 403)
        model.refresh_from_db()
        self.assertEqual(model.title, 'Compact bearing housing')
        self.assertEqual(model.visibility, 'public')
        self.assertTrue(model.download_allowed)

    def test_public_model_is_read_only_for_non_owners(self):
        _, model = self.create_model(visibility='public')
        url = f'/api/cad-models/{model.pk}/'

        update = self.other_client.patch(url, {'title': 'Unauthorized change'}, format='json')
        deleted = self.other_client.delete(url)

        self.assertEqual(update.status_code, 403)
        self.assertEqual(deleted.status_code, 403)
        model.refresh_from_db()
        self.assertEqual(model.title, 'Compact bearing housing')

    def test_downloads_are_owner_or_explicitly_permitted(self):
        _, private_model = self.create_model()
        _, public_model = self.create_model(
            title='Public no-download model',
            visibility='public',
        )

        owner_download = self.owner_client.get(
            f'/api/cad-models/{private_model.pk}/download/'
        )
        hidden_download = self.client.get(
            f'/api/cad-models/{private_model.pk}/download/'
        )
        disabled_download = self.client.get(
            f'/api/cad-models/{public_model.pk}/download/'
        )
        public_model.download_allowed = True
        public_model.save(update_fields=['download_allowed'])
        permitted_download = self.client.get(
            f'/api/cad-models/{public_model.pk}/download/'
        )

        content = b''.join(permitted_download.streaming_content)
        permitted_download.close()
        owner_download.close()
        self.assertEqual(owner_download.status_code, 200)
        self.assertEqual(owner_download['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(hidden_download.status_code, 404)
        self.assertEqual(disabled_download.status_code, 403)
        self.assertEqual(permitted_download.status_code, 200)
        self.assertEqual(content, b'solid test\nfacet normal 0 0 1\nendsolid test\n')

    def test_supported_file_formats_are_accepted(self):
        for extension, expected_format in (
            ('.stl', 'STL'),
            ('.glb', 'GLB'),
            ('.gltf', 'GLTF'),
            ('.step', 'STEP'),
            ('.stp', 'STP'),
        ):
            response, model = self.create_model(
                title=f'Model {expected_format}',
                file=self.valid_file(extension),
            )
            self.assertEqual(response.status_code, 201)
            self.assertEqual(model.file_format, expected_format)

    def test_external_gltf_references_are_rejected(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        upload = SimpleUploadedFile(
            'external.gltf',
            json.dumps({
                'asset': {'version': '2.0'},
                'buffers': [{'uri': 'https://example.invalid/model.bin', 'byteLength': 1}],
            }).encode('utf-8'),
            content_type='model/gltf+json',
        )
        response = self.owner_client.post(
            '/api/cad-models/',
            {'title': 'External glTF', 'category': 'other', 'file': upload},
            format='multipart',
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(CADModel.objects.exists())

    def test_invalid_extensions_content_types_and_content_are_rejected(self):
        cases = (
            self.valid_file('.obj'),
            self.valid_file('.stl', content_type='text/html'),
            self.valid_file('.stl', content_type='model/stl', name='bad.stl'),
        )
        cases = list(cases)
        cases[2].seek(0)
        cases[2] = type(cases[2])(
            'bad.stl',
            b'<script>alert(1)</script>',
            content_type='model/stl',
        )

        for index, upload in enumerate(cases):
            response = self.owner_client.post(
                '/api/cad-models/',
                {
                    'title': f'Invalid model {index}',
                    'category': 'other',
                    'file': upload,
                },
                format='multipart',
            )
            self.assertEqual(response.status_code, 400, response.data)
        self.assertFalse(CADModel.objects.exists())

    def test_upload_size_limit_is_enforced_by_validator(self):
        class OversizedUpload:
            name = 'oversized.stl'
            content_type = 'model/stl'
            size = MAX_CAD_FILE_SIZE + 1

            def seek(self, position):
                return None

        with self.assertRaisesMessage(
            SerializerValidationError,
            'File size must not exceed 50 MB.',
        ):
            validate_cad_upload(OversizedUpload())

    def test_path_like_filenames_are_rejected(self):
        with self.assertRaisesMessage(
            SerializerValidationError,
            'Filename must be a plain name',
        ):
            validate_filename('../private-model.stl')

    def test_admin_can_create_a_model_with_a_validated_upload(self):
        form = CADModelAdminForm(
            data={
                'owner': self.owner.pk,
                'title': 'Admin-reviewed model',
                'description': 'A validated CAD upload.',
                'category': 'other',
                'visibility': 'private',
                'download_allowed': False,
            },
            files={'replacement_file': self.valid_file()},
        )

        self.assertTrue(form.is_valid(), form.errors)
        model = form.save()
        self.assertEqual(model.owner, self.owner)
        self.assertEqual(model.file_format, 'STL')
        self.assertEqual(model.original_filename, 'engineering-model.stl')

    def test_admin_cannot_manage_models_owned_by_another_user(self):
        admin_user = User.objects.create_superuser(
            username='cad-admin',
            email='admin@example.invalid',
            password='admin-password',
        )
        _, model = self.create_model()
        request = RequestFactory().get('/admin/cad_library/cadmodel/')
        request.user = admin_user
        model_admin = CADModelAdmin(CADModel, admin.site)

        self.assertFalse(model_admin.has_view_permission(request, model))
        self.assertFalse(model_admin.has_change_permission(request, model))
        self.assertFalse(model_admin.has_delete_permission(request, model))
        self.assertFalse(model_admin.get_queryset(request).filter(pk=model.pk).exists())

    def test_search_category_filter_pagination_and_newest_order(self):
        _, first = self.create_model(
            title='Searchable bearing assembly',
            category='machine_design',
        )
        _, second = self.create_model(
            title='Thermal bracket',
            category='thermodynamics',
        )

        search = self.owner_client.get('/api/cad-models/', {'search': 'Searchable'})
        category = self.owner_client.get(
            '/api/cad-models/',
            {'category': 'thermodynamics'},
        )
        invalid_category = self.owner_client.get(
            '/api/cad-models/',
            {'category': 'unknown'},
        )

        self.assertEqual([item['id'] for item in search.data['results']], [first.pk])
        self.assertEqual([item['id'] for item in category.data['results']], [second.pk])
        self.assertEqual(invalid_category.status_code, 400)

        for index in range(21):
            CADModel.objects.create(
                owner=self.owner,
                title=f'Published part {index}',
                category='other',
                file='cad_library/test.stl',
                original_filename='test.stl',
                file_format='STL',
                visibility='public',
            )
        first_page = self.client.get('/api/cad-models/', {'page_size': 5})
        self.assertEqual(first_page.data['count'], 21)
        self.assertEqual(len(first_page.data['results']), 5)
        self.assertGreater(
            first_page.data['results'][0]['created_at'],
            first_page.data['results'][-1]['created_at'],
        )
