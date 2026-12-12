from django.conf import settings
from django.db import models
from django.db.models import Q


QUESTION_CATEGORIES = [
    ('mechanical_design', 'Mechanical Design'),
    ('thermodynamics', 'Thermodynamics'),
    ('fluid_mechanics', 'Fluid Mechanics'),
    ('engineering_materials', 'Engineering Materials'),
    ('manufacturing', 'Manufacturing'),
    ('machine_design', 'Machine Design'),
    ('mechanical_vibrations', 'Mechanical Vibrations'),
    ('cad_simulation', 'CAD & Simulation'),
    ('general_engineering', 'General Engineering'),
]


class Question(models.Model):
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_questions',
    )
    title = models.CharField(max_length=180)
    description = models.TextField(max_length=10000)
    category = models.CharField(max_length=32, choices=QUESTION_CATEGORIES)
    tags = models.JSONField(default=list, blank=True)
    view_count = models.PositiveIntegerField(default=0)
    accepted_answer = models.ForeignKey(
        'Answer',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='accepted_for_questions',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at',)

    def __str__(self):
        return self.title


class Answer(models.Model):
    question = models.ForeignKey(
        Question,
        on_delete=models.CASCADE,
        related_name='answers',
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engineering_answers',
    )
    body = models.TextField(max_length=8000)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at',)

    def __str__(self):
        return f'Answer to {self.question_id}'


class QuestionReport(models.Model):
    TARGET_TYPE_CHOICES = [
        ('question', 'Question'),
        ('answer', 'Answer'),
    ]
    REASON_CHOICES = [
        ('spam', 'Spam'),
        ('abuse', 'Abusive or harmful content'),
        ('unsafe', 'Unsafe engineering guidance'),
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
        related_name='engineering_content_reports',
    )
    target_type = models.CharField(max_length=8, choices=TARGET_TYPE_CHOICES)
    target_id = models.PositiveIntegerField()
    target_snapshot = models.CharField(max_length=1000, blank=True)
    question = models.ForeignKey(
        Question,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='reports',
    )
    answer = models.ForeignKey(
        Answer,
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
        related_name='reviewed_engineering_reports',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(target_type='question', answer__isnull=True)
                    | Q(target_type='answer', question__isnull=True)
                ),
                name='community_report_target_type_matches_relation',
            ),
        ]
        ordering = ('status', '-created_at')

    def __str__(self):
        return (
            f'Report on {self.target_type} {self.target_id} '
            f'({self.get_status_display()})'
        )
