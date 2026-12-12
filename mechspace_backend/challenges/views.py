from django.db import IntegrityError
from django.db.models import Count, F, Q
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from projects.models import Project
from engineering_community.services import create_notification, record_activity

from .models import (
    CHALLENGE_CATEGORIES,
    CHALLENGE_DIFFICULTIES,
    Challenge,
    ChallengeComment,
    ChallengeParticipation,
    ChallengeReaction,
    ChallengeReport,
    ChallengeSubmission,
    ChallengeSubmissionFile,
)
from .permissions import (
    ChallengeFileAccessPermission,
    IsCommentAuthor,
    IsSubmissionOwner,
)
from .serializers import (
    ChallengeCommentReadSerializer,
    ChallengeCommentWriteSerializer,
    ChallengeDetailSerializer,
    ChallengeListSerializer,
    ChallengeReportSerializer,
    ChallengeSubmissionCreateSerializer,
    ChallengeSubmissionFileCreateSerializer,
    ChallengeSubmissionFileReadSerializer,
    ChallengeSubmissionFileShareSerializer,
    ChallengeSubmissionReadSerializer,
    ChallengeSubmissionUpdateSerializer,
    OwnedProjectSerializer,
)


class ChallengeFilterSerializer(serializers.Serializer):
    search = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=200,
        default='',
    )
    category = serializers.ChoiceField(
        choices=[('', 'All categories'), *CHALLENGE_CATEGORIES],
        required=False,
        default='',
    )
    difficulty = serializers.ChoiceField(
        choices=[('', 'All difficulties'), *CHALLENGE_DIFFICULTIES],
        required=False,
        default='',
    )
    status = serializers.ChoiceField(
        choices=[
            ('', 'All statuses'),
            ('upcoming', 'Upcoming'),
            ('open', 'Open'),
            ('closed', 'Closed'),
        ],
        required=False,
        default='',
    )
    sort = serializers.ChoiceField(
        choices=[
            ('newest', 'Newest'),
            ('deadline', 'Deadline'),
        ],
        required=False,
        default='newest',
    )


class ChallengePagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = 'page_size'
    max_page_size = 48


class ChallengeSubmissionPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = 'page_size'
    max_page_size = 40


class ChallengeCommentPagination(PageNumberPagination):
    page_size = 30
    page_size_query_param = 'page_size'
    max_page_size = 60


def public_challenge_submissions(challenge):
    return (
        ChallengeSubmission.objects.filter(
            participation__challenge=challenge,
        )
        .select_related(
            'participation__user',
            'participation__user__profile',
            'participation__challenge',
            'linked_project',
            'linked_project__owner',
        )
        .prefetch_related('files')
        .annotate(
            appreciation_count=Count('reactions', distinct=True),
            comment_count=Count(
                'comments',
                filter=Q(comments__submission__isnull=False),
                distinct=True,
            ),
        )
        .order_by('-is_highlighted', '-is_winner', '-submitted_at', '-id')
    )


def comment_response(view, queryset):
    paginator = ChallengeCommentPagination()
    page = paginator.paginate_queryset(queryset, view.request, view=view)
    serializer = ChallengeCommentReadSerializer(
        page,
        many=True,
        context=view.get_serializer_context(),
    )
    return paginator.get_paginated_response(serializer.data)


class ChallengeViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ChallengeDetailSerializer
    pagination_class = ChallengePagination
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        queryset = (
            Challenge.objects.filter(is_published=True)
            .annotate(
                participant_count=Count('participants', distinct=True),
                submission_count=Count(
                    'participants__submission',
                    filter=Q(participants__submission__isnull=False),
                    distinct=True,
                ),
            )
        )

        filters = getattr(self, 'challenge_filters', {})
        search = filters.get('search', '')
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(problem_statement__icontains=search)
            )
        if filters.get('category'):
            queryset = queryset.filter(category=filters['category'])
        if filters.get('difficulty'):
            queryset = queryset.filter(difficulty=filters['difficulty'])

        now = timezone.now()
        status_filter = filters.get('status')
        if status_filter == 'upcoming':
            queryset = queryset.filter(is_closed=False, start_at__gt=now)
        elif status_filter == 'open':
            queryset = queryset.filter(
                is_closed=False,
                start_at__lte=now,
                deadline__gt=now,
            )
        elif status_filter == 'closed':
            queryset = queryset.filter(
                Q(is_closed=True) | Q(deadline__lte=now)
            )

        if filters.get('sort') == 'deadline':
            return queryset.order_by('deadline', 'id')
        return queryset.order_by('-created_at', '-id')

    def list(self, request, *args, **kwargs):
        filter_serializer = ChallengeFilterSerializer(data=request.query_params)
        filter_serializer.is_valid(raise_exception=True)
        self.challenge_filters = filter_serializer.validated_data
        return super().list(request, *args, **kwargs)

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'featured'):
            return [AllowAny()]
        if self.action in ('submissions', 'comments') and self.request.method == 'GET':
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_throttles(self):
        if self.action == 'participate':
            self.throttle_scope = 'challenge_participation'
            return [ScopedRateThrottle()]
        if self.action == 'comments' and self.request.method == 'POST':
            self.throttle_scope = 'challenge_comment'
            return [ScopedRateThrottle()]
        return []

    def get_serializer_class(self):
        if self.action in ('list', 'featured'):
            return ChallengeListSerializer
        return ChallengeDetailSerializer

    @action(detail=False, methods=['get'])
    def featured(self, request):
        featured = self.get_queryset().filter(is_featured=True)[:3]
        serializer = self.get_serializer(featured, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def participate(self, request, pk=None):
        challenge = self.get_object()
        if not challenge.accepts_participation:
            raise PermissionDenied(
                'Registration is available only while the challenge is open.'
            )
        participation, created = ChallengeParticipation.objects.get_or_create(
            challenge=challenge,
            user=request.user,
        )
        if created:
            record_activity(
                request.user,
                'challenge_participated',
                participation=participation,
            )
            create_notification(
                recipient=challenge.created_by,
                actor=request.user,
                kind='challenge_update',
                target_type='challenge_participation',
                target_id=participation.pk,
                url=f'/challenges/{challenge.pk}',
            )
        submission_id = ChallengeSubmission.objects.filter(
            participation=participation,
        ).values_list('id', flat=True).first()
        return Response(
            {
                'id': participation.id,
                'challenge_id': challenge.id,
                'registered_at': participation.registered_at,
                'submission_id': submission_id,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=['get'])
    def submissions(self, request, pk=None):
        challenge = self.get_object()
        paginator = ChallengeSubmissionPagination()
        page = paginator.paginate_queryset(
            public_challenge_submissions(challenge),
            request,
            view=self,
        )
        serializer = ChallengeSubmissionReadSerializer(
            page,
            many=True,
            context=self.get_serializer_context(),
        )
        return paginator.get_paginated_response(serializer.data)

    @action(detail=True, methods=['get', 'post'])
    def comments(self, request, pk=None):
        challenge = self.get_object()
        if request.method == 'GET':
            return comment_response(
                self,
                ChallengeComment.objects.filter(
                    challenge=challenge,
                    submission__isnull=True,
                ).select_related('author', 'author__profile'),
            )

        serializer = ChallengeCommentWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(author=request.user, challenge=challenge)
        create_notification(
            recipient=challenge.created_by,
            actor=request.user,
            kind='challenge_update',
            target_type='challenge_comment',
            target_id=comment.pk,
            url=f'/challenges/{challenge.pk}',
        )
        return Response(
            ChallengeCommentReadSerializer(
                comment,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_201_CREATED,
        )


class ChallengeSubmissionViewSet(viewsets.ModelViewSet):
    pagination_class = ChallengeSubmissionPagination
    permission_classes = [IsSubmissionOwner]
    http_method_names = ['get', 'post', 'patch', 'put', 'delete', 'head', 'options']

    def get_queryset(self):
        return (
            ChallengeSubmission.objects.filter(
                participation__challenge__is_published=True,
            )
            .select_related(
                'participation__user',
                'participation__user__profile',
                'participation__challenge',
                'linked_project',
                'linked_project__owner',
            )
            .prefetch_related('files')
            .annotate(
                appreciation_count=Count('reactions', distinct=True),
                comment_count=Count(
                    'comments',
                    filter=Q(comments__submission__isnull=False),
                    distinct=True,
                ),
            )
        )

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [AllowAny()]
        if self.action == 'comments' and self.request.method == 'GET':
            return [AllowAny()]
        if self.action == 'comments':
            return [IsAuthenticated()]
        if self.action == 'appreciate':
            return [IsAuthenticated()]
        if self.action == 'create':
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsSubmissionOwner()]

    def get_throttles(self):
        if self.action == 'create':
            self.throttle_scope = 'challenge_submission'
            return [ScopedRateThrottle()]
        if self.action == 'comments' and self.request.method == 'POST':
            self.throttle_scope = 'challenge_comment'
            return [ScopedRateThrottle()]
        if self.action == 'appreciate':
            self.throttle_scope = 'challenge_reaction'
            return [ScopedRateThrottle()]
        return []

    def get_serializer_class(self):
        if self.action in ('list', 'retrieve', 'comments', 'appreciate'):
            return ChallengeSubmissionReadSerializer
        if self.action == 'create':
            return ChallengeSubmissionCreateSerializer
        if self.action in ('update', 'partial_update'):
            return ChallengeSubmissionUpdateSerializer
        return ChallengeSubmissionReadSerializer

    def perform_create(self, serializer):
        challenge = serializer.validated_data['challenge']
        participation = get_object_or_404(
            ChallengeParticipation.objects.select_related('challenge'),
            challenge=challenge,
            user=self.request.user,
        )
        if not challenge.accepts_participation:
            raise PermissionDenied(
                'Submissions are only accepted while the challenge is open.'
            )
        if ChallengeSubmission.objects.filter(participation=participation).exists():
            raise ValidationError(
                'You already have a submission for this challenge. Edit it instead.'
            )
        try:
            serializer.save(participation=participation)
        except IntegrityError as error:
            raise ValidationError(
                'A submission already exists for this challenge.'
            ) from error
        submission = serializer.instance
        create_notification(
            recipient=challenge.created_by,
            actor=self.request.user,
            kind='challenge_update',
            target_type='challenge_submission',
            target_id=submission.pk,
            url=f'/challenges/{challenge.pk}',
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        submission = serializer.instance
        return Response(
            ChallengeSubmissionReadSerializer(
                submission,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(
            instance,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            ChallengeSubmissionReadSerializer(
                serializer.instance,
                context=self.get_serializer_context(),
            ).data,
        )

    @action(detail=True, methods=['post'])
    def appreciate(self, request, pk=None):
        submission = self.get_object()
        reaction, created = ChallengeReaction.objects.get_or_create(
            submission=submission,
            user=request.user,
        )
        if not created:
            reaction.delete()
        else:
            create_notification(
                recipient=submission.participation.user,
                actor=request.user,
                kind='challenge_update',
                target_type='challenge_submission',
                target_id=submission.pk,
                url=f'/challenges/{submission.participation.challenge_id}',
            )

        return Response({
            'appreciated': created,
            'appreciation_count': submission.reactions.count(),
        })

    @action(detail=True, methods=['get', 'post'])
    def comments(self, request, pk=None):
        submission = self.get_object()
        if request.method == 'GET':
            return comment_response(
                self,
                ChallengeComment.objects.filter(
                    submission=submission,
                ).select_related('author', 'author__profile'),
            )

        serializer = ChallengeCommentWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(
            author=request.user,
            challenge=submission.participation.challenge,
            submission=submission,
        )
        create_notification(
            recipient=submission.participation.user,
            actor=request.user,
            kind='challenge_update',
            target_type='challenge_comment',
            target_id=comment.pk,
            url=f'/challenges/{submission.participation.challenge_id}',
        )
        return Response(
            ChallengeCommentReadSerializer(
                comment,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_201_CREATED,
        )


class ChallengeSubmissionFileViewSet(viewsets.ModelViewSet):
    queryset = ChallengeSubmissionFile.objects.all()
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = ChallengeSubmissionFile.objects.filter(
            submission__participation__challenge__is_published=True,
        ).select_related(
            'submission__participation__challenge',
            'submission__participation__user',
        )
        if self.request.user.is_authenticated:
            queryset = queryset.filter(
                Q(is_shared=True)
                | Q(submission__participation__user=self.request.user)
            )
        else:
            queryset = queryset.filter(is_shared=True)
        submission_id = self.request.query_params.get('submission')
        if self.action == 'list' and not submission_id:
            return queryset.none()
        if submission_id:
            queryset = queryset.filter(submission_id=submission_id)
        return queryset

    def list(self, request, *args, **kwargs):
        if not request.query_params.get('submission'):
            raise ValidationError({
                'submission': 'Provide a submission ID to list its files.',
            })
        return super().list(request, *args, **kwargs)

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'download'):
            return [AllowAny(), ChallengeFileAccessPermission()]
        if self.action == 'create':
            return [IsAuthenticated()]
        return [IsAuthenticated(), ChallengeFileAccessPermission()]

    def get_throttles(self):
        if self.action == 'create':
            self.throttle_scope = 'challenge_file'
            return [ScopedRateThrottle()]
        return []

    def get_serializer_class(self):
        if self.action == 'create':
            return ChallengeSubmissionFileCreateSerializer
        if self.action in ('update', 'partial_update'):
            return ChallengeSubmissionFileShareSerializer
        return ChallengeSubmissionFileReadSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(
            ChallengeSubmissionFileReadSerializer(
                instance,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        uploaded_file = self.get_object()
        response = FileResponse(
            uploaded_file.file.open('rb'),
            as_attachment=True,
            filename=uploaded_file.original_name,
            content_type='application/octet-stream',
        )
        response['X-Content-Type-Options'] = 'nosniff'
        response['Cache-Control'] = 'private, no-store'
        return response


class ChallengeCommentViewSet(viewsets.ModelViewSet):
    queryset = ChallengeComment.objects.all()
    permission_classes = [IsAuthenticated, IsCommentAuthor]
    http_method_names = ['patch', 'delete', 'head', 'options']
    serializer_class = ChallengeCommentWriteSerializer

    def get_queryset(self):
        return ChallengeComment.objects.filter(
            challenge__is_published=True,
        ).select_related('author', 'challenge', 'submission')


class ChallengeReportCreateView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'challenge_report'

    def post(self, request):
        serializer = ChallengeReportSerializer(
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        report = serializer.save()
        return Response(
            {'id': report.id, 'status': report.status},
            status=status.HTTP_201_CREATED,
        )


class OwnedProjectsView(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = OwnedProjectSerializer

    def get_queryset(self):
        return Project.objects.filter(
            owner=self.request.user,
        ).order_by('name', 'id')
