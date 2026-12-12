import json

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import Client, TestCase, override_settings
from rest_framework.test import APIClient, APITestCase

from projects.models import Project, ProjectCollaborator
from .models import UserProfile


@override_settings(ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'])
class RegistrationTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client(enforce_csrf_checks=True)
        self.registration_data = {
            'first_name': 'Taylor',
            'last_name': 'Morgan',
            'username': 'taylor-m',
            'email': 'taylor@example.com',
            'password': 'Vibrations-2026!',
            'confirm_password': 'Vibrations-2026!',
            'account_type': 'student',
        }

    def post_registration(self, data=None):
        csrf_response = self.client.get('/api/csrf/')
        csrf_token = csrf_response.cookies['csrftoken'].value
        return self.client.post(
            '/api/register/',
            json.dumps(data or self.registration_data),
            content_type='application/json',
            HTTP_X_CSRFTOKEN=csrf_token,
        )

    def test_registration_creates_profile_and_can_log_in(self):
        response = self.post_registration()

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json(), {'detail': 'Registration successful.'})

        user = User.objects.get(username='taylor-m')
        self.assertTrue(user.check_password('Vibrations-2026!'))
        self.assertNotEqual(user.password, 'Vibrations-2026!')
        self.assertEqual(user.first_name, 'Taylor')
        self.assertEqual(user.last_name, 'Morgan')
        self.assertEqual(user.profile.account_type, 'student')
        self.assertNotIn('password', response.json())
        self.assertFalse(self.client.get('/api/user/').json()['authenticated'])

        csrf_response = self.client.get('/api/csrf/')
        login_response = self.client.post(
            '/api/login/',
            json.dumps({
                'username': 'taylor-m',
                'password': 'Vibrations-2026!',
            }),
            content_type='application/json',
            HTTP_X_CSRFTOKEN=csrf_response.cookies['csrftoken'].value,
        )

        self.assertEqual(login_response.status_code, 200)
        self.assertEqual(login_response.json()['username'], 'taylor-m')
        self.assertTrue(self.client.get('/api/user/').json()['authenticated'])

    def test_login_rejects_json_values_that_are_not_objects(self):
        csrf_response = self.client.get('/api/csrf/')
        csrf_token = csrf_response.cookies['csrftoken'].value

        for payload in ([], None, 'not-an-object'):
            with self.subTest(payload=payload):
                response = self.client.post(
                    '/api/login/',
                    json.dumps(payload),
                    content_type='application/json',
                    HTTP_X_CSRFTOKEN=csrf_token,
                )
                self.assertEqual(response.status_code, 400)
                self.assertEqual(
                    response.json(),
                    {'detail': 'Invalid request data.'},
                )

    def test_login_requests_are_rate_limited(self):
        csrf_response = self.client.get('/api/csrf/')
        csrf_token = csrf_response.cookies['csrftoken'].value
        payload = json.dumps({
            'username': 'unknown-user',
            'password': 'incorrect-password',
        })

        responses = [
            self.client.post(
                '/api/login/',
                payload,
                content_type='application/json',
                HTTP_X_CSRFTOKEN=csrf_token,
            )
            for _ in range(6)
        ]

        self.assertEqual([response.status_code for response in responses[:5]], [400] * 5)
        self.assertEqual(responses[5].status_code, 429)

    def test_registration_requires_csrf(self):
        response = self.client.post(
            '/api/register/',
            json.dumps(self.registration_data),
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(username='taylor-m').exists())


    def test_registration_rejects_mismatched_passwords(self):
        data = {
            **self.registration_data,
            'confirm_password': 'a-different-password',
        }

        response = self.post_registration(data)

        self.assertEqual(response.status_code, 400)
        self.assertIn('confirm_password', response.json())
        self.assertFalse(User.objects.filter(username='taylor-m').exists())

    def test_registration_rejects_invalid_email_and_weak_password(self):
        data = {
            **self.registration_data,
            'email': 'not-an-email',
            'password': '123',
            'confirm_password': '123',
        }

        response = self.post_registration(data)

        self.assertEqual(response.status_code, 400)
        self.assertIn('email', response.json())
        self.assertIn('password', response.json())
        self.assertFalse(User.objects.filter(username='taylor-m').exists())

    def test_registration_requires_unique_username(self):
        User.objects.create_user(
            username='Taylor-M',
            password='ExistingPassword-2026!',
        )

        response = self.post_registration()

        self.assertEqual(response.status_code, 400)
        self.assertIn('username', response.json())
        self.assertEqual(User.objects.count(), 1)

    def test_registration_rejects_reserved_demo_username_case_insensitively(self):
        response = self.post_registration({
            **self.registration_data,
            'username': 'MechSpace-Demo',
        })

        self.assertEqual(response.status_code, 400)
        self.assertIn('reserved', response.json()['username'][0].lower())
        self.assertFalse(User.objects.filter(username__iexact='mechspace-demo').exists())

    def test_authenticated_user_cannot_register_another_account(self):
        user = User.objects.create_user(
            username='existing-user',
            password='ExistingPassword-2026!',
        )
        self.client.force_login(user)

        response = self.post_registration()

        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(username='taylor-m').exists())


@override_settings(ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'])
class EngineerProfileAPITests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='portfolio-owner',
            email='owner@example.com',
            password='test-password',
            first_name='Taylor',
            last_name='Morgan',
        )
        self.viewer = User.objects.create_user(
            username='portfolio-viewer',
            email='viewer@example.com',
            password='test-password',
        )
        self.owner_profile = UserProfile.objects.create(
            user=self.owner,
            account_type='engineer',
        )
        UserProfile.objects.create(
            user=self.viewer,
            account_type='student',
        )
        self.public_project = Project.objects.create(
            owner=self.owner,
            name='Published shaft design',
            description='A public project overview.',
            project_type='Machine Design',
            visibility='public',
        )
        self.private_project = Project.objects.create(
            owner=self.owner,
            name='Private prototype',
            description='Confidential project information.',
        )
        self.client.force_authenticate(user=self.owner)

    def test_owner_can_read_and_update_only_safe_profile_fields(self):
        profile_response = self.client.get('/api/profile/')

        self.assertEqual(profile_response.status_code, 200)
        self.assertEqual(profile_response.data['username'], 'portfolio-owner')
        self.assertEqual(profile_response.data['display_name'], 'Taylor Morgan')
        self.assertEqual(profile_response.data['account_type'], 'Engineer')
        self.assertNotIn('email', profile_response.data)
        self.assertNotIn('password', profile_response.data)

        update_response = self.client.patch(
            '/api/profile/',
            {
                'display_name': 'Taylor Morgan',
                'headline': 'Mechanical Engineer',
                'bio': 'Designing reliable mechanical systems.',
                'skills': ['CAD', 'Finite element analysis'],
                'interests': ['Vibration analysis'],
                'email': 'attacker@example.com',
                'user': self.viewer.id,
            },
            format='json',
        )

        self.assertEqual(update_response.status_code, 200)
        self.owner_profile.refresh_from_db()
        self.viewer.refresh_from_db()
        self.assertEqual(self.owner_profile.display_name, 'Taylor Morgan')
        self.assertEqual(self.owner_profile.headline, 'Mechanical Engineer')
        self.assertEqual(self.owner_profile.skills, ['CAD', 'Finite element analysis'])
        self.assertEqual(self.owner_profile.interests, ['Vibration analysis'])
        self.assertEqual(self.owner.email, 'owner@example.com')
        self.assertEqual(self.viewer.username, 'portfolio-viewer')
        self.assertNotIn('email', update_response.data)
        self.assertNotIn('password', update_response.data)

    def test_profile_api_requires_authentication_and_cannot_target_another_user(self):
        anonymous_client = APIClient()
        self.assertEqual(anonymous_client.get('/api/profile/').status_code, 403)
        self.assertEqual(
            anonymous_client.patch(
                '/api/profile/',
                {'bio': 'Not authenticated.'},
                format='json',
            ).status_code,
            403,
        )

        self.client.force_authenticate(user=self.viewer)
        response = self.client.patch(
            '/api/profile/',
            {'bio': 'I can only update my own profile.'},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.owner_profile.refresh_from_db()
        self.assertEqual(self.owner_profile.bio, '')
        self.assertEqual(response.data['username'], 'portfolio-viewer')

    def test_public_profile_is_anonymous_and_only_lists_published_summaries(self):
        ProjectCollaborator.objects.create(
            project=self.private_project,
            user=self.viewer,
        )
        viewer_client = APIClient()
        viewer_client.force_authenticate(user=self.viewer)
        shared_project_response = viewer_client.get(
            f'/api/projects/{self.private_project.id}/'
        )
        self.assertEqual(shared_project_response.status_code, 200)

        response = APIClient().get('/api/engineers/portfolio-owner/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['display_name'], 'Taylor Morgan')
        self.assertEqual(
            [project['name'] for project in response.data['portfolio_projects']],
            ['Published shaft design'],
        )
        self.assertEqual(
            set(response.data['portfolio_projects'][0]),
            {'id', 'name', 'description', 'project_type', 'status', 'created_at'},
        )
        self.assertNotIn('email', response.data)
        self.assertNotIn('password', response.data)
        self.assertNotIn('calculations', response.data)
        self.assertNotIn('files', response.data)
        self.assertNotIn('notes', response.data)

    def test_public_profile_returns_not_found_for_unknown_or_inactive_users(self):
        self.assertEqual(
            APIClient().get('/api/engineers/missing-member/').status_code,
            404,
        )
        self.owner.is_active = False
        self.owner.save(update_fields=['is_active'])

        self.assertEqual(
            APIClient().get('/api/engineers/portfolio-owner/').status_code,
            404,
        )

    def test_profile_rejects_duplicate_skills(self):
        response = self.client.patch(
            '/api/profile/',
            {'skills': ['CAD', 'cad']},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('skills', response.data)
        self.owner_profile.refresh_from_db()
        self.assertEqual(self.owner_profile.skills, [])

    def test_profile_rejects_malformed_or_oversized_skill_lists(self):
        for skills in ('CAD', [{'skill': 'CAD'}], ['CAD'] * 31):
            with self.subTest(skills=skills):
                response = self.client.patch(
                    '/api/profile/',
                    {'skills': skills},
                    format='json',
                )
                self.assertEqual(response.status_code, 400)
