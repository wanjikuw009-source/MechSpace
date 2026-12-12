from datetime import timedelta
from tempfile import TemporaryDirectory

from django.utils import timezone
from django.core.files.storage import default_storage
from django.core.files.uploadedfile import SimpleUploadedFile
from django.contrib.auth.models import User
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from accounts.models import UserProfile
from .models import (
    Calculation,
    DesignParameter,
    Project,
    ProjectCollaborator,
    ProjectFile,
    ProjectNote,
)


@override_settings(ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'])
class ProjectAPITests(APITestCase):
    def setUp(self):
        self.media_directory = TemporaryDirectory()
        self.addCleanup(self.media_directory.cleanup)
        media_settings = override_settings(MEDIA_ROOT=self.media_directory.name)
        media_settings.enable()
        self.addCleanup(media_settings.disable)

        self.user = User.objects.create_user(
            username='project-owner',
            password='test-password',
        )
        self.other_user = User.objects.create_user(
            username='another-user',
            password='test-password',
        )
        self.own_project = Project.objects.create(
            owner=self.user,
            name='My project',
        )
        self.other_project = Project.objects.create(
            owner=self.other_user,
            name='Another project',
        )
        self.client.force_authenticate(user=self.user)

    def test_list_only_returns_projects_owned_by_current_user(self):
        response = self.client.get('/api/projects/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [project['id'] for project in response.data],
            [self.own_project.id],
        )

    def test_create_uses_current_user_as_owner(self):
        response = self.client.post(
            '/api/projects/',
            {
                'name': 'New project',
                'owner': self.other_user.id,
            },
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        project = Project.objects.get(id=response.data['id'])
        self.assertEqual(project.owner, self.user)
        self.assertNotIn('owner', response.data)

    def test_only_owner_can_change_project_visibility(self):
        self.assertEqual(self.own_project.visibility, 'private')
        project_url = f'/api/projects/{self.own_project.id}/'

        published = self.client.patch(
            project_url,
            {'visibility': 'public'},
            format='json',
        )

        self.assertEqual(published.status_code, 200)
        self.assertEqual(published.data['visibility'], 'public')
        self.own_project.refresh_from_db()
        self.assertEqual(self.own_project.visibility, 'public')

        ProjectCollaborator.objects.create(
            project=self.own_project,
            user=self.other_user,
        )
        viewer_client = APIClient()
        viewer_client.force_authenticate(user=self.other_user)
        self.assertEqual(
            viewer_client.get(project_url).data['visibility'],
            'public',
        )
        denied = viewer_client.patch(
            project_url,
            {'visibility': 'private'},
            format='json',
        )

        self.assertEqual(denied.status_code, 403)
        self.own_project.refresh_from_db()
        self.assertEqual(self.own_project.visibility, 'public')

    def test_other_users_projects_cannot_be_retrieved_updated_or_deleted(self):
        detail_url = f'/api/projects/{self.other_project.id}/'

        self.assertEqual(self.client.get(detail_url).status_code, 404)
        self.assertEqual(
            self.client.patch(detail_url, {'name': 'Changed'}, format='json').status_code,
            404,
        )
        self.assertEqual(self.client.delete(detail_url).status_code, 404)
        self.assertTrue(Project.objects.filter(id=self.other_project.id).exists())

    def test_create_note_saves_to_owned_project_and_rejects_other_projects(self):
        response = self.client.post(
            '/api/notes/',
            {
                'project': self.own_project.id,
                'title': 'Initial observations',
                'content': 'Check the shaft alignment.',
            },
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        note = ProjectNote.objects.get(id=response.data['id'])
        self.assertEqual(note.project, self.own_project)
        self.assertEqual(note.title, 'Initial observations')
        self.assertEqual(note.content, 'Check the shaft alignment.')
        listed = self.client.get('/api/notes/')
        self.assertEqual(listed.status_code, 200)
        self.assertEqual([item['id'] for item in listed.data], [note.id])

        rejected = self.client.post(
            '/api/notes/',
            {
                'project': self.other_project.id,
                'title': 'Unauthorized note',
                'content': 'This should not be saved.',
            },
            format='json',
        )

        self.assertEqual(rejected.status_code, 404)
        self.assertFalse(
            ProjectNote.objects.filter(title='Unauthorized note').exists()
        )

    def test_project_overview_returns_real_counts_and_recent_records(self):
        Calculation.objects.create(
            project=self.own_project,
            name='Beam stress',
            calculation_type='Beam Calculator',
            inputs={},
            results={},
        )
        DesignParameter.objects.create(
            project=self.own_project,
            name='Shaft diameter',
            value='25',
            unit='mm',
            category='Geometry',
        )
        ProjectFile.objects.create(
            project=self.own_project,
            original_name='assembly.png',
            file=SimpleUploadedFile('assembly.png', b'image bytes'),
        )
        ProjectNote.objects.create(
            project=self.own_project,
            title='Inspection',
            content='Check the shaft alignment.',
        )

        response = self.client.get(
            f'/api/projects/{self.own_project.id}/overview/'
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data['statistics'],
            {
                'calculations': 1,
                'design_parameters': 1,
                'files': 1,
                'notes': 1,
            },
        )
        self.assertEqual(len(response.data['recent_activity']), 4)

    def test_design_parameter_category_can_be_saved_updated_and_deleted(self):
        created = self.client.post(
            '/api/design-parameters/',
            {
                'project': self.own_project.id,
                'name': 'Operating temperature',
                'value': '120',
                'unit': '°C',
                'category': 'Operating Conditions',
            },
            format='json',
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data['category'], 'Operating Conditions')

        detail_url = f'/api/design-parameters/{created.data["id"]}/'
        updated = self.client.patch(
            detail_url,
            {'category': 'Thermal'},
            format='json',
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data['category'], 'Thermal')
        self.assertEqual(self.client.delete(detail_url).status_code, 204)

    def test_project_file_upload_download_delete_and_owner_restrictions(self):
        uploaded = SimpleUploadedFile(
            'layout.png',
            b'engineering image bytes',
            content_type='image/png',
        )
        created = self.client.post(
            '/api/project-files/',
            {
                'project': self.own_project.id,
                'file': uploaded,
                'description': 'Assembly layout preview',
            },
            format='multipart',
        )

        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data['original_name'], 'layout.png')
        self.assertEqual(created.data['file_size'], len(b'engineering image bytes'))
        self.assertEqual(created.data['file_type'], 'PNG')
        self.assertEqual(created.data['description'], 'Assembly layout preview')
        listed = self.client.get('/api/project-files/')
        self.assertEqual(listed.status_code, 200)
        self.assertEqual([item['id'] for item in listed.data], [created.data['id']])
        file_url = f'/api/project-files/{created.data["id"]}/'

        preview = self.client.get(f'{file_url}preview/')
        self.assertEqual(preview.status_code, 200)
        self.assertEqual(preview['Content-Type'], 'image/png')
        preview.close()

        download = self.client.get(f'{file_url}download/')
        self.assertEqual(download.status_code, 200)
        self.assertEqual(b''.join(download.streaming_content), b'engineering image bytes')
        download.close()

        project_file = ProjectFile.objects.get(id=created.data['id'])
        stored_name = project_file.file.name
        self.assertEqual(self.client.delete(file_url).status_code, 204)
        self.assertFalse(default_storage.exists(stored_name))

        unauthorized = self.client.post(
            '/api/project-files/',
            {
                'project': self.other_project.id,
                'file': SimpleUploadedFile('other.dxf', b'drawing'),
            },
            format='multipart',
        )
        self.assertEqual(unauthorized.status_code, 404)

    def test_project_file_rejects_unsupported_extensions_and_hides_other_users_files(self):
        invalid_file = self.client.post(
            '/api/project-files/',
            {
                'project': self.own_project.id,
                'file': SimpleUploadedFile('program.exe', b'not allowed'),
            },
            format='multipart',
        )
        self.assertEqual(invalid_file.status_code, 400)

        other_file = ProjectFile.objects.create(
            project=self.other_project,
            original_name='private.pdf',
            file=SimpleUploadedFile('private.pdf', b'private content'),
        )
        self.assertEqual(self.client.get('/api/project-files/').data, [])
        detail_url = f'/api/project-files/{other_file.id}/download/'
        self.assertEqual(self.client.get(detail_url).status_code, 404)

    def test_unauthenticated_requests_are_rejected(self):
        client = APIClient()

        self.assertEqual(client.get('/api/projects/').status_code, 403)
        self.assertEqual(
            client.post('/api/projects/', {'name': 'New project'}, format='json').status_code,
            403,
        )

    def test_session_writes_require_csrf_and_allow_all_project_mutations(self):
        client = APIClient(enforce_csrf_checks=True)
        self.assertTrue(client.login(username='project-owner', password='test-password'))

        create_url = '/api/projects/'
        self.assertEqual(
            client.post(create_url, {'name': 'CSRF project'}, format='json').status_code,
            403,
        )
        existing_url = f'/api/projects/{self.own_project.id}/'
        self.assertEqual(
            client.patch(existing_url, {'name': 'Changed'}, format='json').status_code,
            403,
        )
        self.assertEqual(
            client.put(
                existing_url,
                {
                    'name': 'Changed',
                    'description': '',
                    'project_type': '',
                    'status': 'planning',
                },
                format='json',
            ).status_code,
            403,
        )
        self.assertEqual(client.delete(existing_url).status_code, 403)

        csrf_response = client.get('/api/csrf/')
        csrf_token = csrf_response.cookies['csrftoken'].value
        csrf_headers = {
            'HTTP_X_CSRFTOKEN': csrf_token,
            'HTTP_ORIGIN': 'http://localhost:5173',
        }

        created = client.post(
            create_url,
            {'name': 'CSRF project'},
            format='json',
            **csrf_headers,
        )
        self.assertEqual(created.status_code, 201)
        detail_url = f'/api/projects/{created.data["id"]}/'

        updated = client.patch(
            detail_url,
            {'status': 'in_progress'},
            format='json',
            **csrf_headers,
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data['status'], 'in_progress')

        replaced = client.put(
            detail_url,
            {
                'name': 'Replaced project',
                'description': '',
                'project_type': '',
                'status': 'planning',
            },
            format='json',
            **csrf_headers,
        )
        self.assertEqual(replaced.status_code, 200)

        deleted = client.delete(detail_url, **csrf_headers)
        self.assertEqual(deleted.status_code, 204)

    def test_owner_can_grant_update_and_revoke_viewer_access(self):
        project_url = f'/api/projects/{self.own_project.id}/collaborators/'
        viewer = User.objects.create_user(
            username='read-only-viewer',
            password='test-password',
        )

        granted = self.client.post(
            project_url,
            {'username': viewer.username},
            format='json',
        )
        self.assertEqual(granted.status_code, 201)
        self.assertEqual(granted.data['collaborator_username'], viewer.username)
        self.assertTrue(granted.data['can_view_files'])
        self.assertFalse(granted.data['can_download_files'])

        updated = self.client.post(
            project_url,
            {
                'username': viewer.username,
                'can_view_files': True,
                'can_download_files': True,
            },
            format='json',
        )
        self.assertEqual(updated.status_code, 200)
        self.assertTrue(updated.data['can_download_files'])

        invalid_permissions = self.client.post(
            project_url,
            {
                'username': viewer.username,
                'can_view_files': False,
                'can_download_files': True,
            },
            format='json',
        )
        self.assertEqual(invalid_permissions.status_code, 400)

        viewer_client = APIClient()
        viewer_client.force_authenticate(user=viewer)
        self.assertEqual(viewer_client.get(project_url).status_code, 403)
        self.assertEqual(
            viewer_client.post(
                project_url,
                {'username': self.user.username},
                format='json',
            ).status_code,
            403,
        )
        self.assertEqual(
            viewer_client.delete(
                project_url,
                {'username': viewer.username},
                format='json',
            ).status_code,
            403,
        )

        revoked = self.client.delete(
            project_url,
            {'username': viewer.username},
            format='json',
        )
        self.assertEqual(revoked.status_code, 204)
        self.assertFalse(
            ProjectCollaborator.objects.filter(
                project=self.own_project,
                user=viewer,
            ).exists()
        )
        self.assertEqual(
            viewer_client.get(f'/api/projects/{self.own_project.id}/').status_code,
            404,
        )

    def test_viewer_can_read_shared_project_records_but_cannot_write(self):
        calculation = Calculation.objects.create(
            project=self.own_project,
            name='Viewer protected calculation',
            calculation_type='Beam Calculator',
            inputs={'load': 5000},
            results={'maximumMoment': 3750},
        )
        parameter = DesignParameter.objects.create(
            project=self.own_project,
            name='Shaft diameter',
            value='25',
            unit='mm',
        )
        note = ProjectNote.objects.create(
            project=self.own_project,
            title='Viewer protected note',
            content='Do not change this note.',
        )
        project_file = ProjectFile.objects.create(
            project=self.own_project,
            original_name='viewer-layout.png',
            file=SimpleUploadedFile('viewer-layout.png', b'layout image'),
        )
        viewer = User.objects.create_user(
            username='read-only-viewer',
            password='test-password',
        )
        ProjectCollaborator.objects.create(
            project=self.own_project,
            user=viewer,
        )
        viewer_client = APIClient()
        viewer_client.force_authenticate(user=viewer)

        project_url = f'/api/projects/{self.own_project.id}/'
        calculation_url = f'/api/calculations/{calculation.id}/'
        parameter_url = f'/api/design-parameters/{parameter.id}/'
        note_url = f'/api/notes/{note.id}/'
        file_url = f'/api/project-files/{project_file.id}/'

        project_response = viewer_client.get(project_url)
        self.assertEqual(project_response.status_code, 200)
        self.assertEqual(project_response.data['access_role'], 'viewer')
        self.assertTrue(project_response.data['can_view_files'])
        self.assertFalse(project_response.data['can_download_files'])
        self.assertEqual(
            viewer_client.get(f'{project_url}overview/').status_code,
            200,
        )
        self.assertEqual(
            viewer_client.get(calculation_url).data['results'],
            {'maximumMoment': 3750},
        )
        self.assertEqual(
            viewer_client.get(parameter_url).data['value'],
            '25',
        )
        self.assertEqual(
            viewer_client.get(note_url).data['content'],
            'Do not change this note.',
        )
        self.assertEqual(
            [item['id'] for item in viewer_client.get(
                f'/api/project-files/?project={self.own_project.id}'
            ).data],
            [project_file.id],
        )
        preview = viewer_client.get(f'{file_url}preview/')
        self.assertEqual(preview.status_code, 403)
        self.assertEqual(
            viewer_client.get(f'{file_url}download/').status_code,
            403,
        )

        project_write_responses = [
            viewer_client.patch(
                project_url,
                {'name': 'Altered project', 'status': 'completed'},
                format='json',
            ),
            viewer_client.put(
                project_url,
                {
                    'name': 'Altered project',
                    'description': 'Altered',
                    'project_type': '',
                    'status': 'completed',
                },
                format='json',
            ),
            viewer_client.delete(project_url),
        ]
        self.assertEqual(
            [response.status_code for response in project_write_responses],
            [403, 403, 403],
        )

        calculation_writes = [
            viewer_client.post(
                '/api/calculations/',
                {
                    'project': self.own_project.id,
                    'name': 'Injected calculation',
                    'calculation_type': 'Beam Calculator',
                    'inputs': {},
                    'results': {},
                },
                format='json',
            ),
            viewer_client.patch(
                calculation_url,
                {'results': {'maximumMoment': 0}},
                format='json',
            ),
            viewer_client.delete(calculation_url),
        ]
        self.assertEqual(
            [response.status_code for response in calculation_writes],
            [403, 403, 403],
        )

        parameter_writes = [
            viewer_client.post(
                '/api/design-parameters/',
                {
                    'project': self.own_project.id,
                    'name': 'Injected parameter',
                    'value': '0',
                },
                format='json',
            ),
            viewer_client.patch(
                parameter_url,
                {'value': '0'},
                format='json',
            ),
            viewer_client.delete(parameter_url),
        ]
        self.assertEqual(
            [response.status_code for response in parameter_writes],
            [403, 403, 403],
        )

        note_writes = [
            viewer_client.post(
                '/api/notes/',
                {
                    'project': self.own_project.id,
                    'title': 'Injected note',
                    'content': 'This must not be stored.',
                },
                format='json',
            ),
            viewer_client.patch(
                note_url,
                {'content': 'Altered note'},
                format='json',
            ),
            viewer_client.delete(note_url),
        ]
        self.assertEqual(
            [response.status_code for response in note_writes],
            [403, 403, 403],
        )

        file_writes = [
            viewer_client.post(
                '/api/project-files/',
                {
                    'project': self.own_project.id,
                    'file': SimpleUploadedFile('injected.dxf', b'drawing'),
                },
                format='multipart',
            ),
            viewer_client.put(
                file_url,
                {'description': 'Altered file'},
                format='json',
            ),
            viewer_client.patch(
                file_url,
                {'description': 'Altered file'},
                format='json',
            ),
            viewer_client.delete(file_url),
        ]
        self.assertEqual(
            [response.status_code for response in file_writes],
            [403, 403, 403, 403],
        )
        self.assertEqual(
            viewer_client.get(
                f'/api/projects/{self.own_project.id}/collaborators/'
            ).status_code,
            403,
        )

        self.own_project.refresh_from_db()
        calculation.refresh_from_db()
        parameter.refresh_from_db()
        note.refresh_from_db()
        project_file.refresh_from_db()
        self.assertEqual(self.own_project.name, 'My project')
        self.assertEqual(self.own_project.status, 'planning')
        self.assertEqual(calculation.results, {'maximumMoment': 3750})
        self.assertEqual(parameter.value, '25')
        self.assertEqual(note.content, 'Do not change this note.')
        self.assertEqual(project_file.original_name, 'viewer-layout.png')
        self.assertEqual(
            ProjectFile.objects.filter(project=self.own_project).count(),
            1,
        )

    def test_owner_can_enable_downloads_and_hide_project_files(self):
        project_file = ProjectFile.objects.create(
            project=self.own_project,
            original_name='owner-controlled.pdf',
            file=SimpleUploadedFile('owner-controlled.pdf', b'project pdf'),
        )
        viewer = User.objects.create_user(
            username='read-only-viewer',
            password='test-password',
        )
        collaborator = ProjectCollaborator.objects.create(
            project=self.own_project,
            user=viewer,
        )
        viewer_client = APIClient()
        viewer_client.force_authenticate(user=viewer)
        file_url = f'/api/project-files/{project_file.id}/'
        download_url = f'{file_url}download/'

        self.assertEqual(viewer_client.get(download_url).status_code, 403)
        self.assertEqual(
            viewer_client.get(f'{file_url}preview/').status_code,
            403,
        )

        self.client.post(
            f'/api/projects/{self.own_project.id}/collaborators/',
            {
                'username': viewer.username,
                'can_view_files': True,
                'can_download_files': True,
            },
            format='json',
        )
        download = viewer_client.get(download_url)
        self.assertEqual(download.status_code, 200)
        download.close()
        preview = viewer_client.get(f'{file_url}preview/')
        self.assertEqual(preview.status_code, 200)
        preview.close()

        self.client.post(
            f'/api/projects/{self.own_project.id}/collaborators/',
            {
                'username': viewer.username,
                'can_view_files': False,
                'can_download_files': False,
            },
            format='json',
        )
        self.assertEqual(
            viewer_client.get(
                f'/api/project-files/?project={self.own_project.id}'
            ).data,
            [],
        )
        self.assertEqual(viewer_client.get(file_url).status_code, 404)
        self.assertEqual(
            viewer_client.get(download_url).status_code,
            404,
        )
        self.assertEqual(
            viewer_client.get(
                f'/api/projects/{self.own_project.id}/overview/'
            ).data['statistics']['files'],
            0,
        )
        collaborator.refresh_from_db()
        self.assertFalse(collaborator.can_view_files)
        self.assertFalse(collaborator.can_download_files)


@override_settings(ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'])
class PublicProjectLibraryAPITests(APITestCase):
    def setUp(self):
        self.creator = User.objects.create_user(
            username='ada-engineer',
            password='test-password',
            first_name='Ada',
            last_name='Lovelace',
        )
        UserProfile.objects.create(
            user=self.creator,
            account_type='engineer',
            display_name='Ada Lovelace',
        )
        self.viewer = User.objects.create_user(
            username='library-visitor',
            password='test-password',
        )
        self.older_project = Project.objects.create(
            owner=self.creator,
            name='Thermal turbine',
            description='A compact high-efficiency rotating machine.',
            project_type='Thermodynamics',
            status='completed',
            visibility='public',
        )
        self.newer_project = Project.objects.create(
            owner=self.creator,
            name='Gearbox study',
            description='Exploring a multi-stage transmission.',
            project_type='Machine Design',
            status='in_progress',
            visibility='public',
        )
        Project.objects.filter(pk=self.older_project.pk).update(
            created_at=timezone.now() - timedelta(days=2)
        )
        self.private_project = Project.objects.create(
            owner=self.creator,
            name='Private thermal prototype',
            description='This must never appear in the public library.',
            project_type='Private Category',
            status='planning',
        )
        self.client = APIClient()

    def test_anonymous_library_lists_public_projects_and_categories_only(self):
        response = self.client.get('/api/explore/projects/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {project['id'] for project in response.data['results']},
            {self.older_project.id, self.newer_project.id},
        )
        self.assertNotIn(
            self.private_project.id,
            {project['id'] for project in response.data['results']},
        )
        self.assertIn('Thermodynamics', response.data['categories'])
        self.assertNotIn('Private Category', response.data['categories'])
        card = response.data['results'][0]
        self.assertEqual(card['creator_username'], 'ada-engineer')
        self.assertEqual(card['creator_display_name'], 'Ada Lovelace')

    def test_search_matches_project_name_description_username_and_display_name(self):
        cases = [
            ('turbine', [self.older_project]),
            ('high-efficiency', [self.older_project]),
            ('ada-engineer', [self.newer_project, self.older_project]),
            ('Ada Lovelace', [self.newer_project, self.older_project]),
        ]

        for search, expected_projects in cases:
            with self.subTest(search=search):
                response = self.client.get(
                    '/api/explore/projects/',
                    {'search': search},
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(
                    [project['id'] for project in response.data['results']],
                    [project.id for project in expected_projects],
                )

    def test_category_status_and_date_ordering_filters(self):
        category_response = self.client.get(
            '/api/explore/projects/',
            {'category': 'Thermodynamics'},
        )
        self.assertEqual(
            [project['id'] for project in category_response.data['results']],
            [self.older_project.id],
        )

        status_response = self.client.get(
            '/api/explore/projects/',
            {'status': 'completed'},
        )
        self.assertEqual(
            [project['id'] for project in status_response.data['results']],
            [self.older_project.id],
        )

        oldest_response = self.client.get(
            '/api/explore/projects/',
            {'ordering': 'oldest'},
        )
        newest_response = self.client.get(
            '/api/explore/projects/',
            {'ordering': 'newest'},
        )
        self.assertEqual(
            oldest_response.data['results'][0]['id'],
            self.older_project.id,
        )
        self.assertEqual(
            newest_response.data['results'][0]['id'],
            self.newer_project.id,
        )

        invalid_response = self.client.get(
            '/api/explore/projects/',
            {'ordering': 'random'},
        )
        self.assertEqual(invalid_response.status_code, 400)

    def test_public_details_only_include_explicitly_enabled_records_and_are_read_only(self):
        calculation = Calculation.objects.create(
            project=self.older_project,
            name='Turbine efficiency',
            calculation_type='Thermodynamics',
            inputs={'mass_flow': 2},
            results={'efficiency': 0.84},
        )
        parameter = DesignParameter.objects.create(
            project=self.older_project,
            name='Rotor diameter',
            value='120',
            unit='mm',
        )
        ProjectNote.objects.create(
            project=self.older_project,
            title='Private observation',
            content='Do not expose notes publicly.',
        )
        detail_url = f'/api/explore/projects/{self.older_project.id}/'

        private_details = self.client.get(detail_url)
        self.assertEqual(private_details.status_code, 200)
        self.assertFalse(private_details.data['public_calculations'])
        self.assertFalse(private_details.data['public_design_parameters'])
        self.assertEqual(private_details.data['calculations'], [])
        self.assertEqual(private_details.data['design_parameters'], [])
        self.assertNotIn('notes', private_details.data)
        self.assertNotIn('files', private_details.data)

        write_responses = [
            self.client.post('/api/explore/projects/', {}, format='json'),
            self.client.patch(detail_url, {'name': 'Altered'}, format='json'),
            self.client.delete(detail_url),
        ]
        self.assertEqual(
            [response.status_code for response in write_responses],
            [403, 403, 403],
        )
        self.assertEqual(self.older_project.name, 'Thermal turbine')

        owner_client = APIClient()
        owner_client.force_authenticate(user=self.creator)
        owner_update = owner_client.patch(
            f'/api/projects/{self.older_project.id}/',
            {
                'public_calculations': True,
                'public_design_parameters': True,
            },
            format='json',
        )
        self.assertEqual(owner_update.status_code, 200)

        ProjectCollaborator.objects.create(
            project=self.older_project,
            user=self.viewer,
        )
        viewer_client = APIClient()
        viewer_client.force_authenticate(user=self.viewer)
        self.assertEqual(
            viewer_client.patch(
                f'/api/projects/{self.older_project.id}/',
                {'public_calculations': False},
                format='json',
            ).status_code,
            403,
        )

        published_details = self.client.get(detail_url)
        self.assertEqual(
            [item['id'] for item in published_details.data['calculations']],
            [calculation.id],
        )
        self.assertEqual(
            [item['id'] for item in published_details.data['design_parameters']],
            [parameter.id],
        )
        self.assertEqual(
            published_details.data['calculations'][0]['results'],
            {'efficiency': 0.84},
        )

    def test_private_project_detail_is_hidden_and_existing_sharing_is_separate(self):
        ProjectCollaborator.objects.create(
            project=self.private_project,
            user=self.viewer,
        )
        viewer_client = APIClient()
        viewer_client.force_authenticate(user=self.viewer)

        self.assertEqual(
            self.client.get(
                f'/api/explore/projects/{self.private_project.id}/'
            ).status_code,
            404,
        )
        self.assertEqual(
            viewer_client.get(
                f'/api/projects/{self.private_project.id}/'
            ).status_code,
            200,
        )
