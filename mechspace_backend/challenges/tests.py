from datetime import timedelta
from tempfile import TemporaryDirectory

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from projects.models import Project

from .models import (
    Challenge,
    ChallengeComment,
    ChallengeParticipation,
    ChallengeReaction,
    ChallengeReport,
    ChallengeSubmission,
    ChallengeSubmissionFile,
)


@override_settings(ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'])
class EngineeringChallengesAPITests(APITestCase):
    def setUp(self):
        cache.clear()
        self.media_directory = TemporaryDirectory()
        media_settings = override_settings(MEDIA_ROOT=self.media_directory.name)
        media_settings.enable()
        self.addCleanup(media_settings.disable)
        self.addCleanup(self.media_directory.cleanup)

        self.owner = User.objects.create_user(
            username='challenge-engineer',
            email='owner@example.invalid',
            password='test-password',
        )
        self.member = User.objects.create_user(
            username='challenge-member',
            email='member@example.invalid',
            password='test-password',
        )
        self.admin = User.objects.create_superuser(
            username='challenge-admin',
            email='admin@example.invalid',
            password='admin-password',
        )
        now = timezone.now()
        self.challenge = Challenge.objects.create(
            title='Design a compact lifting fixture',
            description='Develop a safe fixture for repeatable workshop lifting.',
            problem_statement='Design and explain a lifting fixture for the stated load.',
            requirements='Include a free-body diagram and basic sizing calculations.',
            constraints='Keep the design compact and use a conservative safety factor.',
            submission_instructions='Provide a short technical report.',
            category='mechanical_design',
            difficulty='intermediate',
            start_at=now - timedelta(days=1),
            deadline=now + timedelta(days=10),
            is_published=True,
            created_by=self.admin,
        )
        self.owner_client = APIClient()
        self.owner_client.force_authenticate(user=self.owner)
        self.member_client = APIClient()
        self.member_client.force_authenticate(user=self.member)

    def create_submission(self, client=None, user=None, linked_project=None):
        client = client or self.owner_client
        user = user or self.owner
        client.post(f'/api/challenges/{self.challenge.id}/participate/')
        response = client.post(
            '/api/challenge-submissions/',
            {
                'challenge': self.challenge.id,
                'title': 'Compact pinned lifting fixture',
                'description': (
                    'This submission explains the fixture concept, load path, '
                    'material selection and verification approach.'
                ),
                'linked_project': linked_project.id if linked_project else None,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201, response.data)
        return ChallengeSubmission.objects.get(
            participation__challenge=self.challenge,
            participation__user=user,
        )

    def test_anonymous_browsing_exposes_only_published_challenges(self):
        Challenge.objects.create(
            title='Unpublished challenge',
            description='Not available to visitors.',
            problem_statement='This must remain private until publication.',
            category='thermodynamics',
            difficulty='beginner',
            start_at=timezone.now() - timedelta(days=1),
            deadline=timezone.now() + timedelta(days=1),
            created_by=self.admin,
        )

        listing = self.client.get('/api/challenges/')
        detail = self.client.get(f'/api/challenges/{self.challenge.id}/')

        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data['count'], 1)
        self.assertEqual(listing.data['results'][0]['title'], self.challenge.title)
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data['problem_statement'], self.challenge.problem_statement)
        self.assertNotIn('created_by', detail.data)
        self.assertNotIn('email', detail.data)

    def test_search_filters_status_category_and_sorting(self):
        upcoming = Challenge.objects.create(
            title='Upcoming thermal design',
            description='A future thermal engineering exercise.',
            problem_statement='Plan a compact heat exchanger.',
            category='thermodynamics',
            difficulty='advanced',
            start_at=timezone.now() + timedelta(days=2),
            deadline=timezone.now() + timedelta(days=12),
            is_published=True,
            created_by=self.admin,
        )

        search = self.client.get('/api/challenges/', {'search': 'thermal'})
        category = self.client.get(
            '/api/challenges/',
            {'category': 'thermodynamics'},
        )
        upcoming_filter = self.client.get(
            '/api/challenges/',
            {'status': 'upcoming'},
        )
        invalid_filter = self.client.get(
            '/api/challenges/',
            {'difficulty': 'expert'},
        )
        deadline_sort = self.client.get(
            '/api/challenges/',
            {'sort': 'deadline'},
        )

        self.assertEqual([item['id'] for item in search.data['results']], [upcoming.id])
        self.assertEqual([item['id'] for item in category.data['results']], [upcoming.id])
        self.assertEqual([item['id'] for item in upcoming_filter.data['results']], [upcoming.id])
        self.assertEqual(invalid_filter.status_code, 400)
        self.assertEqual(deadline_sort.data['results'][0]['id'], self.challenge.id)

    def test_participation_submission_edits_and_withdrawal_are_owner_limited(self):
        anonymous_registration = self.client.post(
            f'/api/challenges/{self.challenge.id}/participate/'
        )
        registered = self.owner_client.post(
            f'/api/challenges/{self.challenge.id}/participate/'
        )
        self.assertEqual(anonymous_registration.status_code, 403)
        self.assertEqual(registered.status_code, 201)
        self.assertEqual(
            ChallengeParticipation.objects.filter(
                challenge=self.challenge,
                user=self.owner,
            ).count(),
            1,
        )

        submission = self.create_submission()
        url = f'/api/challenge-submissions/{submission.id}/'
        denied_update = self.member_client.patch(
            url,
            {'title': 'A different member changed this'},
            format='json',
        )
        owner_update = self.owner_client.patch(
            url,
            {'title': 'Updated compact lifting fixture'},
            format='json',
        )
        denied_delete = self.member_client.delete(url)

        self.assertEqual(denied_update.status_code, 403)
        self.assertEqual(owner_update.status_code, 200)
        self.assertEqual(denied_delete.status_code, 403)
        self.assertTrue(ChallengeSubmission.objects.filter(pk=submission.id).exists())

        withdrawn = self.owner_client.delete(url)
        self.assertEqual(withdrawn.status_code, 204)
        self.assertFalse(ChallengeSubmission.objects.filter(pk=submission.id).exists())

    def test_public_submissions_hide_private_projects_and_account_fields(self):
        project = Project.objects.create(
            owner=self.owner,
            name='Private lifting fixture analysis',
            description='Private project details.',
            visibility='private',
        )
        submission = self.create_submission(linked_project=project)

        owner_response = self.owner_client.get(
            f'/api/challenge-submissions/{submission.id}/'
        )
        public_response = self.client.get(
            f'/api/challenges/{self.challenge.id}/submissions/'
        )
        public_submission = public_response.data['results'][0]

        self.assertEqual(owner_response.data['linked_project_id'], project.id)
        self.assertIsNone(owner_response.data['linked_project'])
        self.assertIsNone(public_submission['linked_project_id'])
        self.assertIsNone(public_submission['linked_project'])
        self.assertEqual(public_submission['author_username'], self.owner.username)
        self.assertNotIn('email', public_submission)

        project.visibility = 'public'
        project.save(update_fields=['visibility'])
        public_after_publish = self.client.get(
            f'/api/challenge-submissions/{submission.id}/'
        )
        self.assertEqual(
            public_after_publish.data['linked_project'],
            {
                'id': project.id,
                'name': project.name,
                'project_type': project.project_type,
                'creator_username': self.owner.username,
            },
        )

    def test_file_upload_share_download_and_deadline_restrictions(self):
        submission = self.create_submission()
        upload = self.owner_client.post(
            '/api/challenge-files/',
            {
                'submission': submission.id,
                'file': self.make_png(),
            },
            format='multipart',
        )
        self.assertEqual(upload.status_code, 201, upload.data)
        uploaded_file = ChallengeSubmissionFile.objects.get(pk=upload.data['id'])
        self.assertFalse(uploaded_file.is_shared)

        private_download = self.client.get(
            f'/api/challenge-files/{uploaded_file.id}/download/'
        )
        self.assertEqual(private_download.status_code, 404)

        shared = self.owner_client.patch(
            f'/api/challenge-files/{uploaded_file.id}/',
            {'is_shared': True},
            format='json',
        )
        self.assertEqual(shared.status_code, 200)
        public_download = self.client.get(
            f'/api/challenge-files/{uploaded_file.id}/download/'
        )
        self.assertEqual(public_download.status_code, 200)
        self.assertEqual(public_download['X-Content-Type-Options'], 'nosniff')
        public_download.close()

        self.challenge.deadline = timezone.now() - timedelta(seconds=1)
        self.challenge.save(update_fields=['deadline'])
        late_upload = self.owner_client.post(
            '/api/challenge-files/',
            {
                'submission': submission.id,
                'file': self.make_png('late.png'),
            },
            format='multipart',
        )
        late_edit = self.owner_client.patch(
            f'/api/challenge-submissions/{submission.id}/',
            {'title': 'Late update'},
            format='json',
        )
        late_share_change = self.owner_client.patch(
            f'/api/challenge-files/{uploaded_file.id}/',
            {'is_shared': False},
            format='json',
        )

        self.assertEqual(late_upload.status_code, 400)
        self.assertEqual(late_edit.status_code, 403)
        self.assertEqual(late_share_change.status_code, 403)

    def test_file_type_size_and_non_owner_access_are_rejected(self):
        submission = self.create_submission()
        invalid_upload = self.owner_client.post(
            '/api/challenge-files/',
            {
                'submission': submission.id,
                'file': self.make_png('malware.exe', b'MZbad'),
            },
            format='multipart',
        )
        oversized_upload = self.owner_client.post(
            '/api/challenge-files/',
            {
                'submission': submission.id,
                'file': self.make_png(
                    'too-large.png',
                    b'\x89PNG\r\n\x1a\n' + (b'x' * (20 * 1024 * 1024)),
                ),
            },
            format='multipart',
        )
        valid_upload = self.owner_client.post(
            '/api/challenge-files/',
            {
                'submission': submission.id,
                'file': self.make_png(),
            },
            format='multipart',
        )
        self.assertEqual(invalid_upload.status_code, 400)
        self.assertEqual(oversized_upload.status_code, 400)
        self.assertEqual(valid_upload.status_code, 201)

        file_id = valid_upload.data['id']
        non_owner_delete = self.member_client.delete(
            f'/api/challenge-files/{file_id}/'
        )
        self.assertEqual(non_owner_delete.status_code, 404)
        self.assertTrue(ChallengeSubmissionFile.objects.filter(pk=file_id).exists())

    def test_reactions_comments_and_reports_are_available_to_members(self):
        submission = self.create_submission()
        reaction_url = f'/api/challenge-submissions/{submission.id}/appreciate/'
        first_reaction = self.member_client.post(reaction_url)
        second_reaction = self.member_client.post(reaction_url)

        self.assertEqual(first_reaction.status_code, 200)
        self.assertTrue(first_reaction.data['appreciated'])
        self.assertEqual(second_reaction.status_code, 200)
        self.assertFalse(second_reaction.data['appreciated'])
        self.assertEqual(
            ChallengeReaction.objects.filter(
                submission=submission,
                user=self.member,
            ).count(),
            0,
        )

        comment_response = self.member_client.post(
            f'/api/challenge-submissions/{submission.id}/comments/',
            {'body': 'The load path is clear; consider adding a fatigue check.'},
            format='json',
        )
        self.assertEqual(comment_response.status_code, 201)
        comment = ChallengeComment.objects.get(pk=comment_response.data['id'])
        forbidden_comment_edit = self.owner_client.patch(
            f'/api/challenge-comments/{comment.id}/',
            {'body': 'Edited by another member.'},
            format='json',
        )
        own_comment_edit = self.member_client.patch(
            f'/api/challenge-comments/{comment.id}/',
            {'body': 'Please include a fatigue check for cyclic loading.'},
            format='json',
        )
        self.assertEqual(forbidden_comment_edit.status_code, 403)
        self.assertEqual(own_comment_edit.status_code, 200)

        report_response = self.member_client.post(
            '/api/challenge-reports/',
            {
                'target_type': 'submission',
                'target_id': submission.id,
                'reason': 'unsafe',
                'details': 'Please review the stated load assumption.',
            },
            format='json',
        )
        self.assertEqual(report_response.status_code, 201)
        report = ChallengeReport.objects.get(pk=report_response.data['id'])
        self.assertEqual(report.reporter, self.member)
        self.assertEqual(report.status, 'open')

        self.client.force_login(self.admin)
        moderation_page = self.client.get(
            f'/admin/challenges/challengereport/{report.id}/change/'
        )
        self.assertEqual(moderation_page.status_code, 200)
        self.assertContains(moderation_page, 'Please review the stated load assumption.')

    def test_challenge_management_is_admin_only(self):
        member_create = self.owner_client.post(
            '/api/challenges/',
            {
                'title': 'Unauthorized challenge',
                'description': 'Members cannot create official challenges.',
            },
            format='json',
        )
        self.assertEqual(member_create.status_code, 405)

        self.client.force_login(self.admin)
        admin_add_page = self.client.get('/admin/challenges/challenge/add/')
        self.assertEqual(admin_add_page.status_code, 200)
        now = timezone.now()
        start_at = now + timedelta(days=1)
        deadline = now + timedelta(days=8)
        admin_create = self.client.post(
            '/admin/challenges/challenge/add/',
            {
                'title': 'Administrator-authored materials challenge',
                'description': 'A moderated public engineering challenge.',
                'problem_statement': 'Select and justify a suitable material.',
                'requirements': 'Compare strength and manufacturability.',
                'constraints': 'Use plain text in the submission.',
                'submission_instructions': 'Explain assumptions and calculations.',
                'category': 'engineering_materials',
                'difficulty': 'beginner',
                'start_at_0': start_at.strftime('%Y-%m-%d'),
                'start_at_1': start_at.strftime('%H:%M:%S'),
                'deadline_0': deadline.strftime('%Y-%m-%d'),
                'deadline_1': deadline.strftime('%H:%M:%S'),
                'is_published': 'on',
            },
        )
        self.assertEqual(admin_create.status_code, 302)
        created_challenge = Challenge.objects.get(
            title='Administrator-authored materials challenge'
        )
        self.assertEqual(created_challenge.created_by, self.admin)
        self.assertTrue(created_challenge.is_published)

    @staticmethod
    def make_png(name='fixture.png', content=b'\x89PNG\r\n\x1a\nfake image data'):
        from django.core.files.uploadedfile import SimpleUploadedFile

        return SimpleUploadedFile(name, content, content_type='image/png')
