import mimetypes

from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.db.models import Count, Exists, OuterRef, Prefetch, Q
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import (
    Activity,
    ContentReport,
    Discussion,
    DiscussionReaction,
    DiscussionReply,
    EngineeringGroup,
    GroupMembership,
    Notification,
    Tutorial,
    TutorialLike,
)
from .permissions import can_access_group, is_group_moderator
from .serializers import (
    ContentReportSerializer,
    DiscussionReplySerializer,
    DiscussionSerializer,
    EngineerCardSerializer,
    GroupMemberSerializer,
    GroupSerializer,
    TutorialDetailSerializer,
    TutorialListSerializer,
    TutorialWriteSerializer,
    display_name,
    validate_plain_text,
)
from .services import create_notification, record_activity, remove_activity


User = get_user_model()


class CommunityPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 60


class EngineerDirectoryFilterSerializer(serializers.Serializer):
    search = serializers.CharField(required=False, allow_blank=True, max_length=100)


class EngineerDirectoryView(ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = EngineerCardSerializer
    pagination_class = CommunityPagination

    def get_queryset(self):
        filters = EngineerDirectoryFilterSerializer(data=self.request.query_params)
        filters.is_valid(raise_exception=True)
        search = filters.validated_data.get('search', '').strip()
        queryset = User.objects.filter(
            is_active=True,
            profile__isnull=False,
        ).select_related('profile')
        if search:
            queryset = queryset.filter(
                Q(username__icontains=search)
                | Q(profile__display_name__icontains=search)
                | Q(profile__headline__icontains=search)
            )
        return queryset.order_by('username')


class ActivitySerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source='actor.username', read_only=True)
    actor_display_name = serializers.SerializerMethodField()
    title = serializers.SerializerMethodField()
    summary = serializers.SerializerMethodField()
    url = serializers.SerializerMethodField()
    activity_type = serializers.CharField(source='kind', read_only=True)

    class Meta:
        model = Activity
        fields = (
            'id',
            'activity_type',
            'actor_username',
            'actor_display_name',
            'title',
            'summary',
            'url',
            'created_at',
        )

    def get_actor_display_name(self, activity):
        return display_name(activity.actor)

    def get_title(self, activity):
        if activity.project_id:
            return activity.project.name
        if activity.cad_model_id:
            return activity.cad_model.title
        if activity.tutorial_id:
            return activity.tutorial.title
        if activity.discussion_id:
            return activity.discussion.title
        return activity.participation.challenge.title

    def get_summary(self, activity):
        if activity.project_id:
            return activity.project.description[:240]
        if activity.cad_model_id:
            return activity.cad_model.description[:240]
        if activity.tutorial_id:
            return activity.tutorial.description[:240]
        if activity.discussion_id:
            return activity.discussion.body[:240]
        return activity.participation.challenge.description[:240]

    def get_url(self, activity):
        if activity.project_id:
            return f'/explore/{activity.project_id}'
        if activity.cad_model_id:
            return f'/cad-library/{activity.cad_model_id}'
        if activity.tutorial_id:
            return f'/tutorials/{activity.tutorial_id}'
        if activity.discussion_id:
            return f'/groups/{activity.discussion.group_id}#discussion-{activity.discussion_id}'
        return f'/challenges/{activity.participation.challenge_id}'


class ActivityFeedView(ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ActivitySerializer
    pagination_class = CommunityPagination

    def get_queryset(self):
        queryset = Activity.objects.filter(
            actor__is_active=True,
        ).select_related(
            'actor',
            'actor__profile',
            'project',
            'cad_model',
            'tutorial',
            'discussion',
            'discussion__group',
            'participation',
            'participation__challenge',
        ).filter(
            Q(
                project__isnull=False,
                project__visibility='public',
                project__owner__is_active=True,
            )
            | Q(
                cad_model__isnull=False,
                cad_model__visibility='public',
                cad_model__owner__is_active=True,
            )
            | Q(
                tutorial__isnull=False,
                tutorial__publication_status='published',
                tutorial__author__is_active=True,
            )
            | Q(
                discussion__isnull=False,
                discussion__group__visibility='public',
                discussion__author__is_active=True,
            )
            | Q(
                participation__isnull=False,
                participation__challenge__is_published=True,
                participation__user__is_active=True,
            )
        )
        return queryset.order_by('-created_at', '-id')


class EngineeringGroupViewSet(viewsets.ModelViewSet):
    serializer_class = GroupSerializer
    pagination_class = CommunityPagination
    http_method_names = ['get', 'post', 'patch', 'put', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = EngineeringGroup.objects.select_related(
            'owner',
            'owner__profile',
        ).annotate(
            member_count=Count(
                'memberships',
                filter=Q(memberships__status='approved'),
                distinct=True,
            ),
            discussion_count=Count('discussions', distinct=True),
        )
        queryset = queryset.filter(owner__is_active=True)
        if self.request.user.is_authenticated:
            queryset = queryset.filter(
                Q(visibility='public')
                | Q(owner=self.request.user)
                | Q(
                    memberships__user=self.request.user,
                    memberships__status='approved',
                )
            )
            membership_queryset = GroupMembership.objects.filter(
                user=self.request.user,
            )
            queryset = queryset.prefetch_related(
                Prefetch(
                    'memberships',
                    queryset=membership_queryset,
                    to_attr='_viewer_memberships',
                )
            )
        else:
            queryset = queryset.filter(visibility='public')
        search = self.request.query_params.get('search', '').strip()[:100]
        category = self.request.query_params.get('category', '')
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) | Q(description__icontains=search)
            )
        if category:
            valid_categories = {
                value
                for value, _label in EngineeringGroup._meta.get_field('category').choices
            }
            if category not in valid_categories:
                raise ValidationError({'category': 'Choose a valid group category.'})
            queryset = queryset.filter(category=category)
        return queryset.distinct().order_by('-created_at', '-id')

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'cover'):
            return [AllowAny()]
        if self.action in ('members', 'discussions') and self.request.method == 'GET':
            return [AllowAny()]
        if self.action == 'create':
            return [IsAuthenticated()]
        return [IsAuthenticated()]

    def get_throttles(self):
        if self.action == 'create' or self.action in {
            'join',
            'leave',
            'invite',
            'approve_member',
            'remove_member',
            'set_member_role',
        }:
            self.throttle_scope = 'community_group'
            return [ScopedRateThrottle()]
        return []

    def get_serializer_class(self):
        return GroupSerializer

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def perform_update(self, serializer):
        if serializer.instance.owner_id != self.request.user.pk:
            raise PermissionDenied('Only the group owner can edit group information.')
        serializer.save()

    def perform_destroy(self, instance):
        if instance.owner_id != self.request.user.pk:
            raise PermissionDenied('Only the group owner can delete this group.')
        instance.delete()

    def _require_moderator(self, group):
        if not is_group_moderator(group, self.request.user):
            raise PermissionDenied('Only this group owner or an administrator can manage members.')

    @action(detail=True, methods=['post'])
    def join(self, request, pk=None):
        try:
            group = self.get_object()
        except Http404:
            group = get_object_or_404(
                EngineeringGroup.objects.filter(
                    visibility='private',
                    owner__is_active=True,
                ),
                pk=pk,
            )
        if group.owner_id == request.user.pk:
            return Response({'status': 'owner'})
        current = GroupMembership.objects.filter(
            group=group,
            user=request.user,
        ).first()
        if current:
            return Response({'status': current.status, 'role': current.role})
        membership_status = 'approved' if group.visibility == 'public' else 'pending'
        try:
            membership, created = GroupMembership.objects.get_or_create(
                group=group,
                user=request.user,
                defaults={'status': membership_status},
            )
        except IntegrityError:
            membership = GroupMembership.objects.get(group=group, user=request.user)
            created = False
        if created:
            for recipient in self._group_moderators(group):
                create_notification(
                    recipient=recipient,
                    actor=request.user,
                    kind='group_membership',
                    target_type='group',
                    target_id=group.pk,
                    url=f'/groups/{group.pk}',
                )
        return Response(
            {'status': membership.status, 'role': membership.role},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=['post'])
    def leave(self, request, pk=None):
        group = self.get_object()
        if group.owner_id == request.user.pk:
            raise PermissionDenied('A group owner cannot leave their own group.')
        membership = GroupMembership.objects.filter(
            group=group,
            user=request.user,
        ).first()
        if membership:
            membership_id = membership.pk
            membership.delete()
            for recipient in self._group_moderators(group):
                create_notification(
                    recipient=recipient,
                    actor=request.user,
                    kind='group_membership',
                    target_type='group',
                    target_id=membership_id,
                    url=f'/groups/{group.pk}',
                )
        return Response(status=status.HTTP_204_NO_CONTENT)

    def _group_moderators(self, group):
        admin_ids = GroupMembership.objects.filter(
            group=group,
            status='approved',
            role='admin',
        ).values_list('user_id', flat=True)
        return User.objects.filter(
            Q(pk=group.owner_id) | Q(pk__in=admin_ids),
            is_active=True,
        ).distinct()

    @action(detail=True, methods=['post'])
    def invite(self, request, pk=None):
        group = self.get_object()
        self._require_moderator(group)
        username = request.data.get('username')
        if not isinstance(username, str) or not username.strip():
            raise ValidationError({'username': 'A username is required.'})
        invited_user = get_object_or_404(
            User.objects.filter(is_active=True),
            username=username.strip(),
        )
        if invited_user.pk == group.owner_id:
            raise ValidationError({'username': 'The group owner is already an administrator.'})
        membership, created = GroupMembership.objects.get_or_create(
            group=group,
            user=invited_user,
            defaults={'status': 'approved'},
        )
        if not created and membership.status != 'approved':
            membership.status = 'approved'
            membership.save(update_fields=('status',))
        if created or membership.status == 'approved':
            create_notification(
                recipient=invited_user,
                actor=request.user,
                kind='group_membership',
                target_type='group',
                target_id=group.pk,
                url=f'/groups/{group.pk}',
            )
        return Response(
            {'id': membership.pk, 'status': membership.status},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @action(detail=True, methods=['get'], url_path='members')
    def members(self, request, pk=None):
        group = self.get_object()
        if not can_access_group(group, request.user):
            raise PermissionDenied('You must be an approved group member to view this group.')
        queryset = GroupMembership.objects.filter(
            group=group,
            user__is_active=True,
        ).select_related('user', 'user__profile')
        if not is_group_moderator(group, request.user):
            queryset = queryset.filter(status='approved')
        page = self.paginate_queryset(queryset)
        serializer = GroupMemberSerializer(
            page if page is not None else queryset,
            many=True,
            context=self.get_serializer_context(),
        )
        if page is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path=r'members/(?P<membership_id>[^/.]+)/approve')
    def approve_member(self, request, pk=None, membership_id=None):
        group = self.get_object()
        self._require_moderator(group)
        membership = get_object_or_404(
            GroupMembership.objects.select_related('user'),
            pk=membership_id,
            group=group,
        )
        membership.status = 'approved'
        membership.save(update_fields=('status',))
        create_notification(
            recipient=membership.user,
            actor=request.user,
            kind='group_membership',
            target_type='group',
            target_id=group.pk,
            url=f'/groups/{group.pk}',
        )
        return Response({'id': membership.pk, 'status': membership.status})

    @action(detail=True, methods=['delete'], url_path=r'members/(?P<membership_id>[^/.]+)/remove')
    def remove_member(self, request, pk=None, membership_id=None):
        group = self.get_object()
        self._require_moderator(group)
        membership = get_object_or_404(
            GroupMembership.objects.select_related('user'),
            pk=membership_id,
            group=group,
        )
        if membership.user_id == group.owner_id:
            raise PermissionDenied('The group owner cannot be removed.')
        if membership.role == 'admin' and group.owner_id != request.user.pk:
            raise PermissionDenied('Only the group owner can remove an administrator.')
        create_notification(
            recipient=membership.user,
            actor=request.user,
            kind='group_membership',
            target_type='group',
            target_id=group.pk,
            url='/groups',
        )
        membership.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'], url_path=r'members/(?P<membership_id>[^/.]+)/role')
    def set_member_role(self, request, pk=None, membership_id=None):
        group = self.get_object()
        if group.owner_id != request.user.pk:
            raise PermissionDenied('Only the group owner can assign administrators.')
        role = request.data.get('role')
        if role not in {'member', 'admin'}:
            raise ValidationError({'role': 'Choose member or admin.'})
        membership = get_object_or_404(
            GroupMembership,
            pk=membership_id,
            group=group,
            status='approved',
        )
        membership.role = role
        membership.save(update_fields=('role',))
        return Response({'id': membership.pk, 'role': membership.role})

    @action(detail=True, methods=['get'], url_path='discussions')
    def discussions(self, request, pk=None):
        group = self.get_object()
        queryset = Discussion.objects.filter(group=group).select_related(
            'author',
            'author__profile',
        ).annotate(
            reply_count=Count('replies', distinct=True),
            reaction_count=Count('reactions', distinct=True),
        ).order_by('-created_at', '-id')
        if request.user.is_authenticated:
            queryset = queryset.annotate(
                has_reacted=Exists(
                    DiscussionReaction.objects.filter(
                        discussion_id=OuterRef('pk'),
                        user=request.user,
                    )
                )
            )
        page = self.paginate_queryset(queryset)
        serializer = DiscussionSerializer(
            page if page is not None else queryset,
            many=True,
            context=self.get_serializer_context(),
        )
        if page is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='cover')
    def cover(self, request, pk=None):
        group = self.get_object()
        if not group.cover_image:
            raise PermissionDenied('This group has no cover image.')
        response = FileResponse(
            group.cover_image.open('rb'),
            content_type=mimetypes.guess_type(group.cover_image.name)[0] or 'application/octet-stream',
        )
        response['X-Content-Type-Options'] = 'nosniff'
        response['Cache-Control'] = 'private, no-store'
        return response


class DiscussionWriteSerializer(serializers.ModelSerializer):
    group = serializers.PrimaryKeyRelatedField(queryset=EngineeringGroup.objects.all())

    class Meta:
        model = Discussion
        fields = ('id', 'group', 'title', 'body')
        read_only_fields = ('id',)

    def validate_title(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 6:
            raise serializers.ValidationError('Discussion title must be at least 6 characters.')
        return value

    def validate_body(self, value):
        value = validate_plain_text(value).strip()
        if len(value) < 10:
            raise serializers.ValidationError('Discussion text must be at least 10 characters.')
        return value


class DiscussionUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Discussion
        fields = ('title', 'body')

    validate_title = DiscussionWriteSerializer.validate_title
    validate_body = DiscussionWriteSerializer.validate_body


class DiscussionViewSet(viewsets.ModelViewSet):
    pagination_class = CommunityPagination
    http_method_names = ['get', 'post', 'patch', 'put', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = Discussion.objects.select_related(
            'group',
            'author',
            'author__profile',
        ).annotate(
            reply_count=Count('replies', distinct=True),
            reaction_count=Count('reactions', distinct=True),
        )
        if self.request.user.is_authenticated:
            queryset = queryset.annotate(
                has_reacted=Exists(
                    DiscussionReaction.objects.filter(
                        discussion_id=OuterRef('pk'),
                        user=self.request.user,
                    )
                )
            )
        if self.request.user.is_authenticated:
            queryset = queryset.filter(
                Q(group__visibility='public')
                | Q(group__owner=self.request.user)
                | Q(
                    group__memberships__user=self.request.user,
                    group__memberships__status='approved',
                )
            )
        else:
            queryset = queryset.filter(group__visibility='public')
        group_id = self.request.query_params.get('group')
        if group_id:
            queryset = queryset.filter(group_id=group_id)
        return queryset.distinct().order_by('-created_at', '-id')

    def get_permissions(self):
        if self.action in ('list', 'retrieve') or (
            self.action == 'replies' and self.request.method == 'GET'
        ):
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_throttles(self):
        if self.action in ('create', 'replies') and self.request.method == 'POST':
            self.throttle_scope = 'community_discussion'
            return [ScopedRateThrottle()]
        if self.action == 'react':
            self.throttle_scope = 'community_reaction'
            return [ScopedRateThrottle()]
        return []

    def get_serializer_class(self):
        if self.action == 'create':
            return DiscussionWriteSerializer
        if self.action in ('update', 'partial_update'):
            return DiscussionUpdateSerializer
        return DiscussionSerializer

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if not can_access_group(obj.group, request.user):
            raise PermissionDenied('This group discussion is not available to you.')
        if request.method in {'PUT', 'PATCH'} and obj.author_id != request.user.pk:
            raise PermissionDenied('You can only edit your own discussion.')
        if request.method == 'DELETE' and (
            obj.author_id != request.user.pk
            and not is_group_moderator(obj.group, request.user)
        ):
            raise PermissionDenied('Only the author or group moderators can delete this discussion.')

    def perform_create(self, serializer):
        group = serializer.validated_data['group']
        if group.owner_id != self.request.user.pk and not GroupMembership.objects.filter(
            group=group,
            user=self.request.user,
            status='approved',
        ).exists():
            raise PermissionDenied('Join the group before starting a discussion.')
        discussion = serializer.save(author=self.request.user)
        if group.visibility == 'public':
            record_activity(
                self.request.user,
                'discussion_created',
                discussion=discussion,
            )

    @action(detail=True, methods=['get', 'post'])
    def replies(self, request, pk=None):
        discussion = self.get_object()
        if request.method == 'GET':
            queryset = discussion.replies.select_related(
                'author',
                'author__profile',
            ).annotate(
                reaction_count=Count('reactions', distinct=True),
            ).order_by('created_at', 'id')
            if request.user.is_authenticated:
                queryset = queryset.annotate(
                    has_reacted=Exists(
                        DiscussionReaction.objects.filter(
                            reply_id=OuterRef('pk'),
                            user=request.user,
                        )
                    )
                )
            page = self.paginate_queryset(queryset)
            serializer = DiscussionReplySerializer(
                page if page is not None else queryset,
                many=True,
                context=self.get_serializer_context(),
            )
            if page is not None:
                return self.get_paginated_response(serializer.data)
            return Response(serializer.data)
        if discussion.group.owner_id != request.user.pk and not GroupMembership.objects.filter(
            group=discussion.group,
            user=request.user,
            status='approved',
        ).exists():
            raise PermissionDenied('Join the group before replying.')
        serializer = DiscussionReplySerializer(data={
            'discussion': discussion.pk,
            'body': request.data.get('body', ''),
        })
        serializer.is_valid(raise_exception=True)
        reply = serializer.save(author=request.user, discussion=discussion)
        create_notification(
            recipient=discussion.author,
            actor=request.user,
            kind='discussion_reply',
            target_type='discussion',
            target_id=discussion.pk,
            url=f'/groups/{discussion.group_id}#discussion-{discussion.pk}',
        )
        return Response(
            DiscussionReplySerializer(
                reply,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['post'])
    def react(self, request, pk=None):
        discussion = self.get_object()
        if discussion.group.owner_id != request.user.pk and not GroupMembership.objects.filter(
            group=discussion.group,
            user=request.user,
            status='approved',
        ).exists():
            raise PermissionDenied('Join the group before reacting.')
        reaction, created = DiscussionReaction.objects.get_or_create(
            discussion=discussion,
            user=request.user,
        )
        if not created:
            reaction.delete()
        else:
            create_notification(
                recipient=discussion.author,
                actor=request.user,
                kind='contribution_reaction',
                target_type='discussion',
                target_id=discussion.pk,
                url=f'/groups/{discussion.group_id}#discussion-{discussion.pk}',
            )
        return Response({
            'reacted': created,
            'reaction_count': discussion.reactions.count(),
        })


class DiscussionReplyViewSet(viewsets.ModelViewSet):
    serializer_class = DiscussionReplySerializer
    http_method_names = ['get', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = DiscussionReply.objects.select_related(
            'discussion__group',
            'discussion__author',
            'author',
            'author__profile',
        ).annotate(reaction_count=Count('reactions', distinct=True))
        if self.request.user.is_authenticated:
            queryset = queryset.annotate(
                has_reacted=Exists(
                    DiscussionReaction.objects.filter(
                        reply_id=OuterRef('pk'),
                        user=self.request.user,
                    )
                )
            )
        if self.request.user.is_authenticated:
            queryset = queryset.filter(
                Q(discussion__group__visibility='public')
                | Q(discussion__group__owner=self.request.user)
                | Q(
                    discussion__group__memberships__user=self.request.user,
                    discussion__group__memberships__status='approved',
                )
            )
        else:
            queryset = queryset.filter(discussion__group__visibility='public')
        return queryset.distinct()

    def get_permissions(self):
        if self.action in ('list', 'retrieve') and self.request.method in {'GET', 'HEAD', 'OPTIONS'}:
            return [AllowAny()]
        return [IsAuthenticated()]

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if not can_access_group(obj.discussion.group, request.user):
            raise PermissionDenied('This discussion reply is not available to you.')
        if request.method in {'PUT', 'PATCH'} and obj.author_id != request.user.pk:
            raise PermissionDenied('You can only edit your own reply.')
        if request.method == 'DELETE' and (
            obj.author_id != request.user.pk
            and not is_group_moderator(obj.discussion.group, request.user)
        ):
            raise PermissionDenied('Only the author or group moderators can delete this reply.')

    def get_throttles(self):
        if self.action == 'create':
            self.throttle_scope = 'community_discussion'
            return [ScopedRateThrottle()]
        if self.action == 'react':
            self.throttle_scope = 'community_reaction'
            return [ScopedRateThrottle()]
        return []

    @action(detail=True, methods=['post'])
    def react(self, request, pk=None):
        reply = self.get_object()
        if reply.discussion.group.owner_id != request.user.pk and not GroupMembership.objects.filter(
            group=reply.discussion.group,
            user=request.user,
            status='approved',
        ).exists():
            raise PermissionDenied('Join the group before reacting.')
        reaction, created = DiscussionReaction.objects.get_or_create(
            reply=reply,
            user=request.user,
        )
        if not created:
            reaction.delete()
        else:
            create_notification(
                recipient=reply.author,
                actor=request.user,
                kind='contribution_reaction',
                target_type='reply',
                target_id=reply.pk,
                url=f'/groups/{reply.discussion.group_id}#discussion-{reply.discussion_id}',
            )
        return Response({
            'reacted': created,
            'reaction_count': reply.reactions.count(),
        })


class TutorialViewSet(viewsets.ModelViewSet):
    pagination_class = CommunityPagination
    http_method_names = ['get', 'post', 'patch', 'put', 'delete', 'head', 'options']

    def get_queryset(self):
        queryset = Tutorial.objects.select_related(
            'author',
            'author__profile',
        ).annotate(like_count=Count('likes', distinct=True))
        if self.request.user.is_authenticated:
            queryset = queryset.annotate(
                has_liked=Exists(
                    TutorialLike.objects.filter(
                        tutorial_id=OuterRef('pk'),
                        user=self.request.user,
                    )
                )
            )
        if self.request.user.is_authenticated:
            queryset = queryset.filter(
                Q(publication_status='published')
                | Q(author=self.request.user)
            )
        else:
            queryset = queryset.filter(publication_status='published')
        search = self.request.query_params.get('search', '').strip()[:100]
        category = self.request.query_params.get('category', '')
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(author__username__icontains=search)
                | Q(author__profile__display_name__icontains=search)
            )
        if category:
            queryset = queryset.filter(category=category)
        return queryset.order_by('-created_at', '-id')

    def get_permissions(self):
        if self.action in ('list', 'retrieve', 'cover'):
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_throttles(self):
        if self.action == 'create':
            self.throttle_scope = 'community_tutorial'
            return [ScopedRateThrottle()]
        if self.action == 'useful':
            self.throttle_scope = 'community_reaction'
            return [ScopedRateThrottle()]
        return []

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return TutorialWriteSerializer
        if self.action == 'retrieve':
            return TutorialDetailSerializer
        return TutorialListSerializer

    def perform_create(self, serializer):
        tutorial = serializer.save(author=self.request.user)
        if tutorial.publication_status == 'published':
            record_activity(
                self.request.user,
                'tutorial_published',
                tutorial=tutorial,
            )

    def perform_update(self, serializer):
        if serializer.instance.author_id != self.request.user.pk:
            raise PermissionDenied('Only the tutorial author can edit this tutorial.')
        tutorial = serializer.save()
        if tutorial.publication_status == 'published':
            record_activity(
                self.request.user,
                'tutorial_published',
                tutorial=tutorial,
            )
        else:
            remove_activity(tutorial=tutorial)

    def perform_destroy(self, instance):
        if instance.author_id != self.request.user.pk:
            raise PermissionDenied('Only the tutorial author can delete this tutorial.')
        instance.delete()

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if self.action == 'useful':
            return
        if request.method not in {'GET', 'HEAD', 'OPTIONS'} and obj.author_id != request.user.pk:
            raise PermissionDenied('Only the tutorial author can change this tutorial.')

    @action(detail=True, methods=['post'])
    def useful(self, request, pk=None):
        tutorial = self.get_object()
        if tutorial.publication_status != 'published':
            raise PermissionDenied('Only published tutorials can receive useful votes.')
        like, created = TutorialLike.objects.get_or_create(
            tutorial=tutorial,
            user=request.user,
        )
        if not created:
            like.delete()
        else:
            create_notification(
                recipient=tutorial.author,
                actor=request.user,
                kind='tutorial_interaction',
                target_type='tutorial',
                target_id=tutorial.pk,
                url=f'/tutorials/{tutorial.pk}',
            )
        return Response({
            'useful': created,
            'like_count': tutorial.likes.count(),
        })

    @action(detail=True, methods=['get'], url_path='cover')
    def cover(self, request, pk=None):
        tutorial = self.get_object()
        if not tutorial.cover_image:
            raise PermissionDenied('This tutorial has no cover image.')
        response = FileResponse(
            tutorial.cover_image.open('rb'),
            content_type=mimetypes.guess_type(tutorial.cover_image.name)[0] or 'application/octet-stream',
        )
        response['X-Content-Type-Options'] = 'nosniff'
        response['Cache-Control'] = 'private, no-store'
        return response


class CommunityReportCreateView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'community_report'

    def post(self, request):
        serializer = ContentReportSerializer(
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        try:
            report = serializer.save()
        except IntegrityError as error:
            raise ValidationError(
                'You have already reported this content.'
            ) from error
        return Response(
            {'id': report.pk, 'status': report.status},
            status=status.HTTP_201_CREATED,
        )


class NotificationSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(
        source='actor.username',
        allow_null=True,
        read_only=True,
    )
    actor_display_name = serializers.SerializerMethodField()
    message = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = (
            'id',
            'kind',
            'actor_username',
            'actor_display_name',
            'message',
            'target_type',
            'target_id',
            'target_url',
            'is_read',
            'created_at',
        )
        read_only_fields = fields

    def get_actor_display_name(self, notification):
        return display_name(notification.actor) if notification.actor else 'MechSpace'

    def get_message(self, notification):
        labels = {
            'discussion_reply': 'replied to your discussion',
            'contribution_reaction': 'reacted to your contribution',
            'group_membership': 'updated group membership',
            'tutorial_interaction': 'found your tutorial useful',
            'challenge_update': 'interacted with your challenge activity',
        }
        return f'{self.get_actor_display_name(notification)} {labels[notification.kind]}.'


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationSerializer
    pagination_class = CommunityPagination
    permission_classes = [IsAuthenticated]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        return Notification.objects.filter(
            recipient=self.request.user,
        ).select_related('actor', 'actor__profile').order_by('-created_at', '-id')

    @action(detail=False, methods=['get'])
    def unread_count(self, request):
        return Response({
            'count': self.get_queryset().filter(is_read=False).count(),
        })

    @action(detail=True, methods=['post'], url_path='read')
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        if not notification.is_read:
            notification.is_read = True
            notification.save(update_fields=('is_read',))
        return Response({'id': notification.pk, 'is_read': True})

    @action(detail=False, methods=['post'], url_path='read-all')
    def mark_all_read(self, request):
        updated = self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({'updated': updated})
