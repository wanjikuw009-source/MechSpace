from datetime import timedelta
from tempfile import TemporaryDirectory

from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from accounts.models import UserProfile
from challenges.models import Challenge, ChallengeParticipation
from projects.models import Project

from .models import (
    Activity,
    ContentReport,
    Discussion,
    EngineeringGroup,
    GroupMembership,
    Notification,
    Tutorial,
    TutorialLike,
)


@override_settings(ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'])
class EngineeringCommunityAPITests(APITestCase):
    def setUp(self):
        cache.clear()
        self.media_directory = TemporaryDirectory()
        media_settings = override_settings(MEDIA_ROOT=self.media_directory.name)
        media_settings.enable()
        self.addCleanup(media_settings.disable)
        self.addCleanup(self.media_directory.cleanup)

        self.owner = User.objects.create_user(
            username='community-owner',
            email='owner@example.invalid',
            password='test-password',
        )
        self.member = User.objects.create_user(
            username='community-member',
            email='member@example.invalid',
            password='test-password',
        )
        self.other = User.objects.create_user(
            username='community-other',
            email='other@example.invalid',
            password='test-password',
        )
        self.admin = User.objects.create_superuser(
            username='community-moderator',
            email='moderator@example.invalid',
            password='test-password',
        )
        for user, name in (
            (self.owner, 'Owner Engineer'),
            (self.member, 'Member Engineer'),
            (self.other, 'Other Engineer'),
            (self.admin, 'Community Moderator'),
        ):
            UserProfile.objects.create(
                user=user,
                account_type='engineer',
                display_name=name,
                headline='Mechanical engineering',
            )

        self.owner_client = APIClient()
        self.owner_client.force_authenticate(user=self.owner)
        self.member_client = APIClient()
        self.member_client.force_authenticate(user=self.member)
        self.other_client = APIClient()
        self.other_client.force_authenticate(user=self.other)

    def create_group(self, client=None, **overrides):
        client = client or self.owner_client
        data = {
            'name': 'Mechanical Design Circle',
            'description': 'A group for practical mechanical design discussions.',
            'category': 'mechanical_design',
            'visibility': 'public',
            **overrides,
        }
        response = client.post('/api/social/groups/', data, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        return EngineeringGroup.objects.get(pk=response.data['id'])

    def create_tutorial(self, client=None, **overrides):
        client = client or self.owner_client
        data = {
            'title': 'A practical shaft design workflow',
            'description': (
                'A concise guide to organizing an initial shaft design review.'
            ),
            'category': 'mechanical_design',
            'content': (
                'Start by defining the loads, boundary conditions, material '
                'assumptions, and the calculations that need independent review.'
            ),
            'publication_status': 'draft',
            **overrides,
        }
        response = client.post('/api/social/tutorials/', data, format='json')
        self.assertEqual(response.status_code, 201, response.data)
        return Tutorial.objects.get(pk=response.data['id'])

    def test_public_profiles_and_directory_have_no_following_data(self):
        profile = self.owner_client.get('/api/engineers/community-member/').data
        directory = self.client.get('/api/social/engineers/').data['results']

        self.assertNotIn('follower_count', profile)
        self.assertNotIn('following_count', profile)
        self.assertNotIn('is_following', profile)
        self.assertNotIn('follower_count', directory[0])
        self.assertNotIn('is_following', directory[0])

    def test_following_endpoints_are_removed(self):
        endpoints = (
            f'/api/social/engineers/{self.member.username}/follow/',
            f'/api/social/engineers/{self.member.username}/followers/',
            f'/api/social/engineers/{self.member.username}/following/',
        )
        for endpoint in endpoints:
            with self.subTest(endpoint=endpoint):
                self.assertEqual(self.owner_client.get(endpoint).status_code, 404)

    def test_empty_community_groups_tutorials_and_challenges_return_empty_lists(self):
        for endpoint in (
            '/api/social/feed/',
            '/api/social/groups/',
            '/api/social/tutorials/',
            '/api/challenges/',
        ):
            with self.subTest(endpoint=endpoint):
                response = self.client.get(endpoint)
                self.assertEqual(response.status_code, 200, response.data)
                self.assertEqual(response.data['count'], 0)
                self.assertEqual(response.data['results'], [])

    def test_general_feed_includes_all_public_sources_and_excludes_private_sources(self):
        public_project = Project.objects.create(
            owner=self.member,
            name='Published shaft design',
            description='A public project overview.',
            visibility='public',
        )
        private_project = Project.objects.create(
            owner=self.member,
            name='Private prototype project',
            description='Private engineering details.',
            visibility='private',
        )
        outsider_project = Project.objects.create(
            owner=self.other,
            name='Independent public design',
            visibility='public',
        )
        Activity.objects.create(
            actor=self.member,
            kind='project_published',
            project=public_project,
        )
        Activity.objects.create(
            actor=self.member,
            kind='project_published',
            project=private_project,
        )
        Activity.objects.create(
            actor=self.other,
            kind='project_published',
            project=outsider_project,
        )

        authenticated_feed = self.owner_client.get('/api/social/feed/')
        anonymous_feed = self.client.get('/api/social/feed/')
        self.assertEqual(authenticated_feed.status_code, 200)
        self.assertEqual(
            {item['title'] for item in authenticated_feed.data['results']},
            {'Published shaft design', 'Independent public design'},
        )
        self.assertEqual(
            {item['title'] for item in anonymous_feed.data['results']},
            {'Published shaft design', 'Independent public design'},
        )
        self.assertNotIn(
            'Private prototype project',
            [item['title'] for item in anonymous_feed.data['results']],
        )

    def test_public_group_membership_and_discussion_write_permissions(self):
        group = self.create_group()
        joined = self.member_client.post(f'/api/social/groups/{group.pk}/join/')
        duplicate_join = self.member_client.post(
            f'/api/social/groups/{group.pk}/join/'
        )
        denied_post = self.other_client.post(
            '/api/social/discussions/',
            {
                'group': group.pk,
                'title': 'A practical design review',
                'body': 'Let us compare the assumptions behind this design.',
            },
            format='json',
        )
        created = self.member_client.post(
            '/api/social/discussions/',
            {
                'group': group.pk,
                'title': 'A practical design review',
                'body': 'Let us compare the assumptions behind this design.',
            },
            format='json',
        )

        self.assertEqual(joined.status_code, 201)
        self.assertEqual(duplicate_join.status_code, 200)
        self.assertEqual(GroupMembership.objects.filter(group=group).count(), 1)
        self.assertEqual(denied_post.status_code, 403)
        self.assertEqual(created.status_code, 201, created.data)

        reply_response = self.owner_client.post(
            f'/api/social/discussions/{created.data["id"]}/replies/',
            {'body': 'Please share the loading assumptions and material basis.'},
            format='json',
        )
        self.assertEqual(reply_response.status_code, 201, reply_response.data)
        reply_url = f'/api/social/discussion-replies/{reply_response.data["id"]}/'
        denied_edit = self.member_client.patch(
            reply_url,
            {'body': 'Edited by a different member.'},
            format='json',
        )
        self.assertEqual(denied_edit.status_code, 403)

        public_replies = self.client.get(
            f'/api/social/discussions/{created.data["id"]}/replies/'
        )
        self.assertEqual(public_replies.status_code, 200)
        self.assertEqual(public_replies.data['results'][0]['id'], reply_response.data['id'])

    def test_private_group_data_is_hidden_until_owner_invites_member(self):
        group = self.create_group(
            visibility='private',
            name='Private Vibration Research',
        )
        private_detail = self.client.get(f'/api/social/groups/{group.pk}/')
        stranger_detail = self.other_client.get(f'/api/social/groups/{group.pk}/')
        stranger_join = self.other_client.post(f'/api/social/groups/{group.pk}/join/')
        self.assertEqual(stranger_join.status_code, 201)
        self.assertEqual(stranger_join.data['status'], 'pending')
        invited = self.owner_client.post(
            f'/api/social/groups/{group.pk}/invite/',
            {'username': self.member.username},
            format='json',
        )
        member_detail = self.member_client.get(f'/api/social/groups/{group.pk}/')
        member_discussions = self.member_client.get(
            f'/api/social/groups/{group.pk}/discussions/'
        )

        self.assertEqual(private_detail.status_code, 404)
        self.assertEqual(stranger_detail.status_code, 404)
        self.assertEqual(invited.status_code, 201)
        self.assertEqual(member_detail.status_code, 200)
        self.assertEqual(member_discussions.status_code, 200)
        self.assertEqual(member_discussions.data['results'], [])
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.member,
                kind='group_membership',
                target_id=group.pk,
            ).exists()
        )

        denied_edit = self.member_client.patch(
            f'/api/social/groups/{group.pk}/',
            {'name': 'Changed by an ordinary member'},
            format='json',
        )
        denied_admin_grant = self.member_client.post(
            f'/api/social/groups/{group.pk}/members/{invited.data["id"]}/role/',
            {'role': 'admin'},
            format='json',
        )
        self.assertEqual(denied_edit.status_code, 403)
        self.assertEqual(denied_admin_grant.status_code, 403)

    def test_group_owner_can_assign_admin_and_moderate_contributions(self):
        group = self.create_group()
        self.member_client.post(f'/api/social/groups/{group.pk}/join/')
        membership = GroupMembership.objects.get(group=group, user=self.member)
        promoted = self.owner_client.post(
            f'/api/social/groups/{group.pk}/members/{membership.pk}/role/',
            {'role': 'admin'},
            format='json',
        )
        discussion = Discussion.objects.create(
            group=group,
            author=self.member,
            title='A group design discussion',
            body='Review the free-body diagram and load assumptions.',
        )
        moderated_delete = self.owner_client.delete(
            f'/api/social/discussions/{discussion.pk}/'
        )

        self.assertEqual(promoted.status_code, 200)
        self.assertEqual(promoted.data['role'], 'admin')
        self.assertEqual(moderated_delete.status_code, 204)

    def test_tutorial_drafts_are_private_and_publication_creates_one_activity(self):
        tutorial = self.create_tutorial()
        anonymous_list = self.client.get('/api/social/tutorials/')
        owner_detail = self.owner_client.get(f'/api/social/tutorials/{tutorial.pk}/')
        nonowner_detail = self.member_client.get(
            f'/api/social/tutorials/{tutorial.pk}/'
        )
        published = self.owner_client.patch(
            f'/api/social/tutorials/{tutorial.pk}/',
            {'publication_status': 'published'},
            format='json',
        )
        public_detail = self.client.get(f'/api/social/tutorials/{tutorial.pk}/')

        self.assertEqual(anonymous_list.data['count'], 0)
        self.assertEqual(owner_detail.status_code, 200)
        self.assertEqual(nonowner_detail.status_code, 404)
        self.assertEqual(published.status_code, 200, published.data)
        self.assertEqual(public_detail.status_code, 200)
        self.assertEqual(
            Activity.objects.filter(tutorial=tutorial).count(),
            1,
        )
        self.owner_client.patch(
            f'/api/social/tutorials/{tutorial.pk}/',
            {'description': 'Updated description while remaining published.'},
            format='json',
        )
        self.assertEqual(Activity.objects.filter(tutorial=tutorial).count(), 1)

    def test_tutorial_votes_notify_author_without_duplicate_or_self_notifications(self):
        tutorial = self.create_tutorial(publication_status='published')
        self_vote = self.owner_client.post(
            f'/api/social/tutorials/{tutorial.pk}/useful/'
        )
        self.owner_client.post(f'/api/social/tutorials/{tutorial.pk}/useful/')
        member_vote = self.member_client.post(
            f'/api/social/tutorials/{tutorial.pk}/useful/'
        )
        duplicate_vote = self.member_client.post(
            f'/api/social/tutorials/{tutorial.pk}/useful/'
        )
        notification = self.owner_client.get('/api/social/notifications/')
        unread = self.owner_client.get('/api/social/notifications/unread_count/')

        self.assertEqual(self_vote.status_code, 200)
        self.assertEqual(member_vote.data['useful'], True)
        self.assertEqual(duplicate_vote.data['useful'], False)
        self.assertEqual(TutorialLike.objects.filter(tutorial=tutorial).count(), 0)
        self.assertEqual(
            Notification.objects.filter(
                recipient=self.owner,
                kind='tutorial_interaction',
            ).count(),
            1,
        )
        self.assertEqual(notification.data['count'], 1)
        self.assertEqual(unread.data['count'], 1)
        notification_id = notification.data['results'][0]['id']
        marked = self.owner_client.post(
            f'/api/social/notifications/{notification_id}/read/'
        )
        self.assertEqual(marked.status_code, 200)
        self.assertEqual(
            self.owner_client.get('/api/social/notifications/unread_count/').data['count'],
            0,
        )
        read_all = self.owner_client.post('/api/social/notifications/read-all/')
        self.assertEqual(read_all.status_code, 200)

    def test_reports_are_validated_deduplicated_and_available_to_moderators(self):
        tutorial = self.create_tutorial(publication_status='published')
        report_data = {
            'target_type': 'tutorial',
            'target_id': tutorial.pk,
            'reason': 'unsafe',
            'details': 'Please review this engineering guidance.',
        }
        anonymous = self.client.post(
            '/api/social/reports/',
            report_data,
            format='json',
        )
        first = self.member_client.post(
            '/api/social/reports/',
            report_data,
            format='json',
        )
        duplicate = self.member_client.post(
            '/api/social/reports/',
            report_data,
            format='json',
        )
        own_report = self.owner_client.post(
            '/api/social/reports/',
            report_data,
            format='json',
        )

        self.assertEqual(anonymous.status_code, 403)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(duplicate.status_code, 400)
        self.assertEqual(own_report.status_code, 400)
        self.assertEqual(ContentReport.objects.count(), 1)

        moderator_client = APIClient()
        moderator_client.force_login(self.admin)
        admin_response = moderator_client.get(
            f'/admin/engineering_community/contentreport/{first.data["id"]}/change/'
        )
        self.assertEqual(admin_response.status_code, 200)
        self.assertContains(admin_response, 'Please review this engineering guidance.')

    def test_challenge_participation_adds_only_public_activity_and_notification(self):
        now = timezone.now()
        challenge = Challenge.objects.create(
            title='Public engineering challenge',
            description='A published challenge for practical design work.',
            problem_statement='Create and explain an appropriate design concept.',
            category='mechanical_design',
            difficulty='beginner',
            start_at=now - timedelta(days=1),
            deadline=now + timedelta(days=3),
            is_published=True,
            created_by=self.owner,
        )
        unpublished = Challenge.objects.create(
            title='Private challenge',
            description='This challenge is not yet published.',
            problem_statement='This content must not appear in public activity.',
            category='mechanical_design',
            difficulty='beginner',
            start_at=now - timedelta(days=1),
            deadline=now + timedelta(days=3),
            created_by=self.owner,
        )
        response = self.member_client.post(
            f'/api/challenges/{challenge.pk}/participate/'
        )
        private_participation = ChallengeParticipation.objects.create(
            challenge=unpublished,
            user=self.other,
        )
        Activity.objects.create(
            actor=self.other,
            kind='challenge_participated',
            participation=private_participation,
        )
        feed = self.client.get('/api/social/feed/', {'feed': 'discover'})

        self.assertEqual(response.status_code, 201)
        self.assertTrue(
            Activity.objects.filter(
                participation__challenge=challenge,
                actor=self.member,
            ).exists()
        )
        self.assertEqual(
            [item['title'] for item in feed.data['results']],
            [challenge.title],
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.owner,
                kind='challenge_update',
                target_type='challenge_participation',
            ).exists()
        )
