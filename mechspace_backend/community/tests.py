from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from accounts.models import UserProfile

from .models import Answer, Question, QuestionReport


@override_settings(ALLOWED_HOSTS=['localhost', '127.0.0.1', 'testserver'])
class EngineeringCommunityAPITests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username='design-engineer',
            email='owner@example.invalid',
            password='test-password',
        )
        self.answerer = User.objects.create_user(
            username='student-member',
            email='answerer@example.invalid',
            password='test-password',
        )
        self.other_user = User.objects.create_user(
            username='other-member',
            password='test-password',
        )
        UserProfile.objects.create(
            user=self.owner,
            account_type='engineer',
            display_name='Alex Engineer',
        )
        UserProfile.objects.create(
            user=self.answerer,
            account_type='student',
            display_name='Taylor Student',
        )
        self.question = Question.objects.create(
            author=self.owner,
            title='How should I size this shaft?',
            description='I am comparing torsional strength and fatigue limits.',
            category='machine_design',
            tags=['shaft', 'fatigue'],
        )
        self.owner_client = APIClient()
        self.owner_client.force_authenticate(user=self.owner)
        self.answerer_client = APIClient()
        self.answerer_client.force_authenticate(user=self.answerer)

    def test_anonymous_users_can_browse_without_private_account_fields(self):
        response = self.client.get('/api/questions/')

        self.assertEqual(response.status_code, 200)
        question = response.data['results'][0]
        self.assertEqual(question['author_display_name'], 'Alex Engineer')
        self.assertEqual(question['author_username'], self.owner.username)
        self.assertNotIn('email', question)
        self.assertNotIn('author', question)

        detail_response = self.client.get(f'/api/questions/{self.question.id}/')
        self.assertEqual(detail_response.status_code, 200)
        self.assertNotIn('email', detail_response.data)
        self.assertEqual(detail_response.data['view_count'], 1)

    def test_public_answer_uses_username_when_author_has_no_profile(self):
        answer = Answer.objects.create(
            question=self.question,
            author=self.other_user,
            body='Check the load spectrum and verify the fatigue assumptions.',
        )

        response = self.client.get(f'/api/questions/{self.question.id}/')

        self.assertEqual(response.status_code, 200)
        serialized_answer = next(
            item for item in response.data['answers'] if item['id'] == answer.id
        )
        self.assertEqual(
            serialized_answer['author_display_name'],
            self.other_user.username,
        )
        self.assertNotIn('email', serialized_answer)

    def test_question_search_supports_author_name_username_and_category_filter(self):
        by_name = self.client.get('/api/questions/', {'search': 'Alex Engineer'})
        by_username = self.client.get('/api/questions/', {'search': 'design-engineer'})
        by_category = self.client.get(
            '/api/questions/',
            {'category': 'machine_design'},
        )
        wrong_category = self.client.get(
            '/api/questions/',
            {'category': 'thermodynamics'},
        )

        self.assertEqual([item['id'] for item in by_name.data['results']], [self.question.id])
        self.assertEqual([item['id'] for item in by_username.data['results']], [self.question.id])
        self.assertEqual([item['id'] for item in by_category.data['results']], [self.question.id])
        self.assertEqual(wrong_category.data['results'], [])

    def test_question_sorting_and_unanswered_filter(self):
        older_answered = Question.objects.create(
            author=self.owner,
            title='What causes bearing overheating?',
            description='The bearing temperature rises during steady operation.',
            category='machine_design',
        )
        Answer.objects.create(
            question=older_answered,
            author=self.answerer,
            body='Check lubrication, alignment, load and bearing clearance.',
        )
        Answer.objects.create(
            question=older_answered,
            author=self.other_user,
            body='Also verify that the measurement method is consistent.',
        )
        unanswered = self.client.get('/api/questions/', {'sort': 'unanswered'})
        most_answered = self.client.get('/api/questions/', {'sort': 'most_answered'})

        self.assertEqual(
            [item['id'] for item in unanswered.data['results']],
            [self.question.id],
        )
        self.assertEqual(
            most_answered.data['results'][0]['id'],
            older_answered.id,
        )
        self.assertEqual(most_answered.data['results'][0]['answer_count'], 2)

    def test_anonymous_user_cannot_create_question_or_answer(self):
        question_response = self.client.post(
            '/api/questions/',
            {
                'title': 'A new engineering question',
                'description': 'A detailed question description.',
                'category': 'mechanical_design',
                'tags': [],
            },
            format='json',
        )
        answer_response = self.client.post(
            '/api/answers/',
            {'question': self.question.id, 'body': 'A useful engineering answer.'},
            format='json',
        )

        self.assertEqual(question_response.status_code, 403)
        self.assertEqual(answer_response.status_code, 403)

    def test_authenticated_question_creation_sets_author_from_session(self):
        response = self.owner_client.post(
            '/api/questions/',
            {
                'title': 'How can vibration be reduced?',
                'description': 'The assembly has a resonance near its operating speed.',
                'category': 'mechanical_vibrations',
                'tags': ['resonance', 'damping'],
            },
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        question = Question.objects.get(pk=response.data['id'])
        self.assertEqual(question.author, self.owner)
        self.assertEqual(question.tags, ['resonance', 'damping'])

    def test_question_edits_and_deletes_are_limited_to_the_owner(self):
        url = f'/api/questions/{self.question.id}/'
        denied_update = self.answerer_client.patch(
            url,
            {'title': 'Changed by another user'},
            format='json',
        )
        owner_update = self.owner_client.patch(
            url,
            {'title': 'How should this shaft be checked?'},
            format='json',
        )
        denied_delete = self.answerer_client.delete(url)

        self.assertEqual(denied_update.status_code, 403)
        self.assertEqual(owner_update.status_code, 200)
        self.assertEqual(denied_delete.status_code, 403)
        self.assertTrue(Question.objects.filter(pk=self.question.id).exists())

        owner_delete_question = Question.objects.create(
            author=self.owner,
            title='How do I select a coupling?',
            description='I need to match a coupling to a small drive assembly.',
            category='machine_design',
        )
        owner_delete = self.owner_client.delete(
            f'/api/questions/{owner_delete_question.id}/'
        )
        self.assertEqual(owner_delete.status_code, 204)
        self.assertFalse(Question.objects.filter(pk=owner_delete_question.id).exists())

    def test_answers_can_be_created_edited_and_deleted_only_by_their_author(self):
        created = self.answerer_client.post(
            '/api/answers/',
            {
                'question': self.question.id,
                'body': 'Start with the torque spectrum and fatigue loading.',
            },
            format='json',
        )
        self.assertEqual(created.status_code, 201)
        answer = Answer.objects.get(pk=created.data['id'])

        denied_edit = self.owner_client.patch(
            f'/api/answers/{answer.id}/',
            {'body': 'Changed by the question owner.'},
            format='json',
        )
        owner_edit = self.answerer_client.patch(
            f'/api/answers/{answer.id}/',
            {'body': 'Check the torque spectrum and fatigue loading.'},
            format='json',
        )
        denied_delete = self.owner_client.delete(f'/api/answers/{answer.id}/')
        owner_delete = self.answerer_client.delete(f'/api/answers/{answer.id}/')

        self.assertEqual(denied_edit.status_code, 403)
        self.assertEqual(owner_edit.status_code, 200)
        self.assertEqual(denied_delete.status_code, 403)
        self.assertEqual(owner_delete.status_code, 204)

    def test_question_owner_can_accept_only_an_answer_to_their_question(self):
        answer = Answer.objects.create(
            question=self.question,
            author=self.answerer,
            body='Compare the operating torque with the fatigue load spectrum.',
        )
        another_question = Question.objects.create(
            author=self.owner,
            title='What is a suitable bearing?',
            description='I need to select a bearing for this assembly.',
            category='machine_design',
        )
        unrelated_answer = Answer.objects.create(
            question=another_question,
            author=self.answerer,
            body='Start with the required load rating and service conditions.',
        )
        denied = self.answerer_client.post(
            f'/api/questions/{self.question.id}/accept_answer/',
            {'answer_id': answer.id},
            format='json',
        )
        invalid = self.owner_client.post(
            f'/api/questions/{self.question.id}/accept_answer/',
            {'answer_id': unrelated_answer.id},
            format='json',
        )
        accepted = self.owner_client.post(
            f'/api/questions/{self.question.id}/accept_answer/',
            {'answer_id': answer.id},
            format='json',
        )

        self.assertEqual(denied.status_code, 403)
        self.assertEqual(invalid.status_code, 400)
        self.assertEqual(accepted.status_code, 200)
        self.question.refresh_from_db()
        self.assertEqual(self.question.accepted_answer, answer)
        self.assertTrue(accepted.data['answers'][0]['is_accepted'])

    def test_reports_are_authenticated_validated_and_available_to_admin(self):
        anonymous_report = self.client.post(
            '/api/reports/',
            {
                'target_type': 'question',
                'target_id': self.question.id,
                'reason': 'other',
            },
            format='json',
        )
        self.assertEqual(anonymous_report.status_code, 403)

        response = self.answerer_client.post(
            '/api/reports/',
            {
                'target_type': 'question',
                'target_id': self.question.id,
                'reason': 'unsafe',
                'details': 'Please review this engineering guidance.',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        report = QuestionReport.objects.get(pk=response.data['id'])
        self.assertEqual(report.reporter, self.answerer)
        self.assertEqual(report.status, 'open')

        self.owner_client.force_authenticate(user=self.owner)
        self.assertEqual(
            self.owner_client.post(
                '/api/reports/',
                {
                    'target_type': 'question',
                    'target_id': self.question.id,
                    'reason': 'other',
                },
                format='json',
            ).status_code,
            400,
        )

        administrator = User.objects.create_superuser(
            username='community-admin',
            email='admin@example.invalid',
            password='admin-password',
        )
        self.client.force_login(administrator)
        admin_response = self.client.get(
            f'/admin/community/questionreport/{report.id}/change/'
        )
        self.assertEqual(admin_response.status_code, 200)
        self.assertContains(admin_response, 'Please review this engineering guidance.')

    def test_html_markup_is_rejected_for_questions_and_answers(self):
        question_response = self.owner_client.post(
            '/api/questions/',
            {
                'title': 'How does this script behave?',
                'description': '<script>alert(1)</script> unsafe content',
                'category': 'general_engineering',
            },
            format='json',
        )
        answer_response = self.answerer_client.post(
            '/api/answers/',
            {
                'question': self.question.id,
                'body': '<img src=x onerror=alert(1)>',
            },
            format='json',
        )

        self.assertEqual(question_response.status_code, 400)
        self.assertEqual(answer_response.status_code, 400)

    def test_report_remains_available_to_moderators_after_content_deletion(self):
        response = self.answerer_client.post(
            '/api/reports/',
            {
                'target_type': 'question',
                'target_id': self.question.id,
                'reason': 'other',
            },
            format='json',
        )
        self.assertEqual(response.status_code, 201)
        report = QuestionReport.objects.get(pk=response.data['id'])

        self.owner_client.delete(f'/api/questions/{self.question.id}/')
        report.refresh_from_db()

        self.assertIsNone(report.question)
        self.assertEqual(report.target_type, 'question')
        self.assertEqual(report.target_id, self.question.id)
        self.assertEqual(report.target_snapshot, self.question.title)

    def test_question_creation_has_a_scoped_rate_limit(self):
        cache.clear()
        responses = []
        for index in range(6):
            responses.append(self.owner_client.post(
                '/api/questions/',
                {
                    'title': f'How can I estimate bearing life {index}?',
                    'description': 'I am comparing two operating conditions.',
                    'category': 'machine_design',
                },
                format='json',
            ))

        self.assertEqual([response.status_code for response in responses[:5]], [201] * 5)
        self.assertEqual(responses[5].status_code, 429)
