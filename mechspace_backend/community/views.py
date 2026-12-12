from django.db.models import Count, F, Q
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework.pagination import PageNumberPagination

from .models import Answer, QUESTION_CATEGORIES, Question
from .permissions import IsAnswerAuthor, IsQuestionAuthorOrReadOnly
from .serializers import (
    AnswerReadSerializer,
    AnswerWriteSerializer,
    AnswerUpdateSerializer,
    QuestionDetailSerializer,
    QuestionReadSerializer,
    QuestionReportSerializer,
    QuestionWriteSerializer,
)


class QuestionPagination(PageNumberPagination):
    page_size = 20
    max_page_size = 100


class QuestionViewSet(viewsets.ModelViewSet):
    queryset = Question.objects.all()
    pagination_class = QuestionPagination
    permission_classes = [IsQuestionAuthorOrReadOnly]
    http_method_names = ['get', 'post', 'patch', 'put', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = (
            Question.objects.select_related('author', 'author__profile')
            .annotate(answer_count=Count('answers', distinct=True))
        )

        search = self.request.query_params.get('search', '').strip()[:100]
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(author__username__icontains=search)
                | Q(author__profile__display_name__icontains=search)
            )

        category = self.request.query_params.get('category')
        if category:
            category_values = {value for value, _label in QUESTION_CATEGORIES}
            if category not in category_values:
                raise ValidationError({'category': 'Choose a valid engineering category.'})
            queryset = queryset.filter(category=category)

        sort = self.request.query_params.get('sort', 'newest')
        if sort == 'most_answered':
            return queryset.order_by('-answer_count', '-created_at')
        if sort == 'unanswered':
            return queryset.filter(answer_count=0).order_by('-created_at')
        if sort == 'newest':
            return queryset.order_by('-created_at')
        raise ValidationError({'sort': 'Choose newest, most_answered, or unanswered.'})

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [AllowAny()]
        return [IsAuthenticated(), IsQuestionAuthorOrReadOnly()]

    def get_throttles(self):
        if self.action == 'create':
            self.throttle_scope = 'qa_question'
            return [ScopedRateThrottle()]
        return []

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return QuestionDetailSerializer
        if self.action in ('create', 'update', 'partial_update'):
            return QuestionWriteSerializer
        return QuestionReadSerializer

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    def retrieve(self, request, *args, **kwargs):
        question = self.get_object()
        Question.objects.filter(pk=question.pk).update(view_count=F('view_count') + 1)
        question.refresh_from_db(fields=('view_count',))
        serializer = self.get_serializer(question)
        return Response(serializer.data)

    @action(
        detail=True,
        methods=['post'],
        permission_classes=[IsAuthenticated, IsQuestionAuthorOrReadOnly],
    )
    def accept_answer(self, request, pk=None):
        question = self.get_object()
        answer_id = request.data.get('answer_id')
        if not answer_id:
            raise ValidationError({'answer_id': 'An answer_id is required.'})

        try:
            answer = question.answers.get(pk=answer_id)
        except (Answer.DoesNotExist, ValueError, TypeError):
            raise ValidationError({'answer_id': 'Choose an answer to this question.'})

        question.accepted_answer = answer
        question.save(update_fields=('accepted_answer', 'updated_at'))
        return Response(
            QuestionDetailSerializer(
                question,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_200_OK,
        )


class AnswerViewSet(viewsets.ModelViewSet):
    queryset = Answer.objects.select_related(
        'author', 'author__profile', 'question',
    )
    permission_classes = [IsAuthenticated, IsAnswerAuthor]
    http_method_names = ['post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        return Answer.objects.select_related(
            'author', 'author__profile', 'question',
        )

    def get_throttles(self):
        if self.action == 'create':
            self.throttle_scope = 'qa_answer'
            return [ScopedRateThrottle()]
        return []

    def get_serializer_class(self):
        if self.action == 'create':
            return AnswerWriteSerializer
        if self.action in ('update', 'partial_update'):
            return AnswerUpdateSerializer
        return AnswerReadSerializer

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        answer = serializer.instance
        return Response(
            AnswerReadSerializer(answer).data,
            status=status.HTTP_201_CREATED,
            headers=self.get_success_headers(serializer.data),
        )


class QuestionReportCreateView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'qa_report'

    def post(self, request):
        serializer = QuestionReportSerializer(
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        report = serializer.save()
        return Response(
            {'id': report.id, 'status': report.status},
            status=status.HTTP_201_CREATED,
        )
