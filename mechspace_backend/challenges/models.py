from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.utils import timezone

from projects.models import Project


CHALLENGE_CATEGORIES = [
    ('mechanical_design', 'Mechanical Design'),
    ('thermodynamics', 'Thermodynamics'),
    ('fluid_mechanics', 'Fluid Mechanics'),
    ('machine_design', 'Machine Design'),
    ('manufacturing', 'Manufacturing'),
    ('engineering_materials', 'Engineering Materials'),
    ('mechanical_vibrations', 'Mechanical Vibrations'),
    ('cad_simulation', 'CAD & Simulation'),
    ('general_engineering', 'General Engineering'),
]

CHALLENGE_DIFFICULTIES = [
    ('beginner', 'Beginner'),
    ('intermediate', 'Intermediate'),
    ('advanced', 'Advanced'),
]


class Challenge(models.Model):
    title = models.CharField(max_length=200)
    description = models.TextField(max_length=4000)
    problem_statement = models.TextField(max_length=12000)
    requirements = models.TextField(max_length=8000, blank=True)
    constraints = models.TextField(max_length=8000, blank=True)
    submission_instructions = models.TextField(max_length=4000, blank=True)
    category = models.CharField(max_length=32, choices=CHALLENGE_CATEGORIES)
    difficulty = models.CharField(max_length=12, choices=CHALLENGE_DIFFICULTIES)
    start_at = models.DateTimeField(db_index=True)
    deadline = models.DateTimeField(db_index=True)
    is_published = models.BooleanField(default=False, db_index=True)
    is_closed = models.BooleanField(default=False)
    is_featured = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='created_engineering_challenges',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at', '-id')
        constraints = [
            models.CheckConstraint(
                condition=Q(deadline__gt=models.F('start_at')),
                name='challenge_deadline_after_start',
            ),
        ]

    def clean(self):
        super().clean()
        if self.start_at and self.deadline and self.start_at >= self.deadline:
            raise ValidationError({
                'deadline': 'The deadline must be later than the start date.',
            })

    @property
    def status(self):
        now = timezone.now()
        if self.is_closed or now >= self.deadline:
            return 'closed'
        if now < self.start_at:
            return 'upcoming'
        return 'open'

    @property
    def accepts_participation(self):
        return self.is_published and self.status == 'open'

    def __str__(self):
        return self.title


class ChallengeParticipation(models.Model):
    challenge = models.ForeignKey(
        Challenge,
        on_delete=models.CASCADE,
        related_name='participants',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='challenge_participations',
    )
    registered_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('registered_at',)
        constraints = [
            models.UniqueConstraint(
                fields=('challenge', 'user'),
                name='unique_challenge_participant',
            ),
        ]

    def __str__(self):
        return f'{self.user.username} in {self.challenge.title}'


class ChallengeSubmission(models.Model):
    participation = models.OneToOneField(
        ChallengeParticipation,
        on_delete=models.CASCADE,
        related_name='submission',
    )
    title = models.CharField(max_length=200)
    description = models.TextField(max_length=12000)
    linked_project = models.ForeignKey(
        Project,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='challenge_submissions',
    )
    is_winner = models.BooleanField(default=False)
    is_highlighted = models.BooleanField(default=False)
    submitted_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-is_highlighted', '-is_winner', '-submitted_at', '-id')

    def __str__(self):
        return self.title


class ChallengeSubmissionFile(models.Model):
    submission = models.ForeignKey(
        ChallengeSubmission,
        on_delete=models.CASCADE,
        related_name='files',
    )
    file = models.FileField(upload_to='challenge_submissions/%Y/%m/%d/')
    original_name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100)
    file_size = models.PositiveIntegerField()
    is_shared = models.BooleanField(default=False)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('uploaded_at', 'id')

    def __str__(self):
        return self.original_name


class ChallengeReaction(models.Model):
    submission = models.ForeignKey(
        ChallengeSubmission,
        on_delete=models.CASCADE,
        related_name='reactions',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='challenge_reactions',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('submission', 'user'),
                name='unique_challenge_submission_reaction',
            ),
        ]


class ChallengeComment(models.Model):
    challenge = models.ForeignKey(
        Challenge,
        on_delete=models.CASCADE,
        related_name='comments',
    )
    submission = models.ForeignKey(
        ChallengeSubmission,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name='comments',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='challenge_comments',
    )
    body = models.TextField(max_length=3000)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('created_at', 'id')

    def clean(self):
        super().clean()
        if self.submission_id and self.challenge_id != self.submission.participation.challenge_id:
            raise ValidationError({
                'submission': 'The submission must belong to this challenge.',
            })

    def __str__(self):
        return f'Comment by {self.author.username}'


class ChallengeReport(models.Model):
    TARGET_TYPE_CHOICES = [
        ('submission', 'Submission'),
        ('comment', 'Comment'),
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
        related_name='challenge_reports',
    )
    target_type = models.CharField(max_length=10, choices=TARGET_TYPE_CHOICES)
    target_id = models.PositiveIntegerField()
    target_snapshot = models.CharField(max_length=1000, blank=True)
    submission = models.ForeignKey(
        ChallengeSubmission,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='reports',
    )
    comment = models.ForeignKey(
        ChallengeComment,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='reports',
    )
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
        related_name='reviewed_challenge_reports',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ('status', '-created_at')
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(
                        target_type='submission',
                        submission__isnull=False,
                        comment__isnull=True,
                    )
                    | Q(
                        target_type='comment',
                        comment__isnull=False,
                        submission__isnull=True,
                    )
                ),
                name='challenge_report_target_matches_type',
            ),
        ]

    def __str__(self):
        return (
            f'Report on {self.target_type} {self.target_id} '
            f'({self.get_status_display()})'
        )
