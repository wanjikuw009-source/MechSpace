import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q

from cad_library.models import CADModel
from challenges.models import ChallengeParticipation
from projects.models import Project


GROUP_CATEGORIES = [
    ('mechanical_design', 'Mechanical Design'),
    ('cad_3d_modelling', 'CAD and 3D Modelling'),
    ('manufacturing', 'Manufacturing'),
    ('robotics', 'Robotics'),
    ('thermodynamics', 'Thermodynamics'),
    ('fluid_mechanics', 'Fluid Mechanics'),
    ('engineering_materials', 'Engineering Materials'),
    ('mechanical_vibrations', 'Mechanical Vibrations'),
    ('general_engineering', 'General Engineering'),
]

TUTORIAL_CATEGORIES = [
    ('cad_modelling', 'CAD Modelling'),
    ('mechanical_design', 'Mechanical Design'),
    ('engineering_calculations', 'Engineering Calculations'),
    ('manufacturing', 'Manufacturing Processes'),
    ('robotics', 'Robotics'),
    ('engineering_software', 'Engineering Software'),
    ('other', 'Other Technical Subjects'),
]


def cover_upload_path(instance, filename):
    extension = filename.rsplit('.', 1)[-1].lower()
    if extension not in {'jpg', 'jpeg', 'png', 'webp'}:
        extension = 'bin'
    return f'engineering_community/covers/{uuid.uuid4().hex}.{extension}'


class EngineeringGroup(models.Model):
    VISIBILITY_CHOICES = [
        ('public', 'Public'),
        ('private', 'Private'),
    ]

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_groups',
    )
    name = models.CharField(max_length=120)
    description = models.TextField(max_length=3000)
    category = models.CharField(max_length=32, choices=GROUP_CATEGORIES)
    cover_image = models.FileField(
        upload_to=cover_upload_path,
        blank=True,
        null=True,
    )
    visibility = models.CharField(
        max_length=7,
        choices=VISIBILITY_CHOICES,
        default='public',
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at', '-id')
        indexes = [
            models.Index(fields=('visibility', 'category', '-created_at')),
        ]

    def __str__(self):
        return self.name


class GroupMembership(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending approval'),
        ('approved', 'Approved'),
    ]
    ROLE_CHOICES = [
        ('member', 'Member'),
        ('admin', 'Group administrator'),
    ]

    group = models.ForeignKey(
        EngineeringGroup,
        on_delete=models.CASCADE,
        related_name='memberships',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_group_memberships',
    )
    status = models.CharField(
        max_length=8,
        choices=STATUS_CHOICES,
        default='pending',
        db_index=True,
    )
    role = models.CharField(
        max_length=6,
        choices=ROLE_CHOICES,
        default='member',
    )
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('joined_at', 'id')
        constraints = [
            models.UniqueConstraint(
                fields=('group', 'user'),
                name='unique_engineering_group_member',
            ),
        ]
        indexes = [
            models.Index(fields=('group', 'status', 'role')),
        ]

    def __str__(self):
        return f'{self.user_id} in {self.group_id}'


class Discussion(models.Model):
    group = models.ForeignKey(
        EngineeringGroup,
        on_delete=models.CASCADE,
        related_name='discussions',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_group_discussions',
    )
    title = models.CharField(max_length=180)
    body = models.TextField(max_length=10000)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at', '-id')

    def __str__(self):
        return self.title


class DiscussionReply(models.Model):
    discussion = models.ForeignKey(
        Discussion,
        on_delete=models.CASCADE,
        related_name='replies',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_discussion_replies',
    )
    body = models.TextField(max_length=5000)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('created_at', 'id')

    def __str__(self):
        return f'Reply to discussion {self.discussion_id}'


class DiscussionReaction(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_discussion_reactions',
    )
    discussion = models.ForeignKey(
        Discussion,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='reactions',
    )
    reply = models.ForeignKey(
        DiscussionReply,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='reactions',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(discussion__isnull=False, reply__isnull=True)
                    | Q(discussion__isnull=True, reply__isnull=False)
                ),
                name='discussion_reaction_has_one_target',
            ),
            models.UniqueConstraint(
                fields=('user', 'discussion'),
                name='unique_discussion_reaction',
            ),
            models.UniqueConstraint(
                fields=('user', 'reply'),
                name='unique_discussion_reply_reaction',
            ),
        ]


class Tutorial(models.Model):
    PUBLICATION_CHOICES = [
        ('draft', 'Draft'),
        ('published', 'Published'),
    ]

    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_tutorials',
    )
    title = models.CharField(max_length=180)
    description = models.TextField(max_length=2000)
    category = models.CharField(max_length=32, choices=TUTORIAL_CATEGORIES)
    cover_image = models.FileField(
        upload_to=cover_upload_path,
        blank=True,
        null=True,
    )
    content = models.TextField(max_length=30000)
    publication_status = models.CharField(
        max_length=9,
        choices=PUBLICATION_CHOICES,
        default='draft',
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at', '-id')
        indexes = [
            models.Index(fields=('publication_status', 'category', '-created_at')),
        ]

    def __str__(self):
        return self.title


class TutorialLike(models.Model):
    tutorial = models.ForeignKey(
        Tutorial,
        on_delete=models.CASCADE,
        related_name='likes',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_tutorial_likes',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('tutorial', 'user'),
                name='unique_engineering_tutorial_like',
            ),
        ]


class ContentReport(models.Model):
    TARGET_CHOICES = [
        ('discussion', 'Discussion'),
        ('reply', 'Discussion reply'),
        ('tutorial', 'Tutorial'),
    ]
    REASON_CHOICES = [
        ('spam', 'Spam'),
        ('abuse', 'Abusive or harmful content'),
        ('unsafe', 'Unsafe engineering content'),
        ('other', 'Other'),
    ]
    STATUS_CHOICES = [
        ('open', 'Open'),
        ('reviewed', 'Reviewed'),
        ('dismissed', 'Dismissed'),
    ]

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_community_reports',
    )
    target_type = models.CharField(max_length=10, choices=TARGET_CHOICES)
    target_id = models.PositiveIntegerField()
    target_snapshot = models.CharField(max_length=1000, blank=True)
    reason = models.CharField(max_length=12, choices=REASON_CHOICES)
    details = models.CharField(max_length=1000, blank=True)
    status = models.CharField(
        max_length=10,
        choices=STATUS_CHOICES,
        default='open',
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='reviewed_engineering_community_reports',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ('status', '-created_at')
        constraints = [
            models.UniqueConstraint(
                fields=('reporter', 'target_type', 'target_id'),
                name='unique_engineering_content_report',
            ),
        ]

    def __str__(self):
        return f'Report on {self.target_type} {self.target_id}'


class Activity(models.Model):
    KIND_CHOICES = [
        ('project_published', 'Published a project'),
        ('cad_model_published', 'Published a CAD model'),
        ('tutorial_published', 'Published a tutorial'),
        ('discussion_created', 'Started a group discussion'),
        ('challenge_participated', 'Joined an engineering challenge'),
    ]

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_community_activities',
    )
    kind = models.CharField(max_length=32, choices=KIND_CHOICES)
    project = models.OneToOneField(
        Project,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='community_activity',
    )
    cad_model = models.OneToOneField(
        CADModel,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='community_activity',
    )
    tutorial = models.OneToOneField(
        Tutorial,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='community_activity',
    )
    discussion = models.OneToOneField(
        Discussion,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='community_activity',
    )
    participation = models.OneToOneField(
        ChallengeParticipation,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='community_activity',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('-created_at', '-id')
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(
                        project__isnull=False,
                        cad_model__isnull=True,
                        tutorial__isnull=True,
                        discussion__isnull=True,
                        participation__isnull=True,
                    )
                    | Q(
                        project__isnull=True,
                        cad_model__isnull=False,
                        tutorial__isnull=True,
                        discussion__isnull=True,
                        participation__isnull=True,
                    )
                    | Q(
                        project__isnull=True,
                        cad_model__isnull=True,
                        tutorial__isnull=False,
                        discussion__isnull=True,
                        participation__isnull=True,
                    )
                    | Q(
                        project__isnull=True,
                        cad_model__isnull=True,
                        tutorial__isnull=True,
                        discussion__isnull=False,
                        participation__isnull=True,
                    )
                    | Q(
                        project__isnull=True,
                        cad_model__isnull=True,
                        tutorial__isnull=True,
                        discussion__isnull=True,
                        participation__isnull=False,
                    )
                ),
                name='community_activity_has_one_target',
            ),
        ]


class Notification(models.Model):
    KIND_CHOICES = [
        ('discussion_reply', 'Discussion reply'),
        ('contribution_reaction', 'Contribution reaction'),
        ('group_membership', 'Group membership update'),
        ('tutorial_interaction', 'Tutorial interaction'),
        ('challenge_update', 'Challenge update'),
    ]

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_community_notifications',
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='sent_engineering_community_notifications',
    )
    kind = models.CharField(max_length=24, choices=KIND_CHOICES)
    target_type = models.CharField(max_length=32)
    target_id = models.PositiveIntegerField()
    target_url = models.CharField(max_length=255, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('-created_at', '-id')
        constraints = [
            models.UniqueConstraint(
                fields=('recipient', 'actor', 'kind', 'target_type', 'target_id'),
                name='unique_engineering_notification',
            ),
        ]
        indexes = [
            models.Index(fields=('recipient', 'is_read', '-created_at')),
        ]

    def __str__(self):
        return f'{self.kind} notification for {self.recipient_id}'
