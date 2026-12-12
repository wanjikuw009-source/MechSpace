from django.contrib import admin
from django.utils import timezone

from .models import (
    Challenge,
    ChallengeComment,
    ChallengeParticipation,
    ChallengeReport,
    ChallengeSubmission,
    ChallengeSubmissionFile,
)


@admin.register(Challenge)
class ChallengeAdmin(admin.ModelAdmin):
    list_display = (
        'title',
        'category',
        'difficulty',
        'status_label',
        'is_published',
        'is_featured',
        'deadline',
    )
    list_filter = (
        'is_published',
        'is_closed',
        'is_featured',
        'category',
        'difficulty',
    )
    search_fields = ('title', 'description', 'problem_statement')
    readonly_fields = ('created_by', 'created_at', 'updated_at')
    fieldsets = (
        ('Challenge', {
            'fields': (
                'title',
                'description',
                'problem_statement',
                'requirements',
                'constraints',
                'submission_instructions',
                'category',
                'difficulty',
            ),
        }),
        ('Schedule and publication', {
            'fields': (
                'start_at',
                'deadline',
                'is_published',
                'is_closed',
                'is_featured',
            ),
        }),
        ('Administration', {
            'fields': ('created_by', 'created_at', 'updated_at'),
        }),
    )

    @admin.display(description='Current status')
    def status_label(self, challenge):
        return challenge.status.title()

    def save_model(self, request, obj, form, change):
        if not change:
            obj.created_by = request.user
        super().save_model(request, obj, form, change)


@admin.register(ChallengeParticipation)
class ChallengeParticipationAdmin(admin.ModelAdmin):
    list_display = ('challenge', 'user', 'registered_at')
    list_filter = ('challenge', 'registered_at')
    search_fields = ('challenge__title', 'user__username')
    readonly_fields = ('registered_at',)


@admin.register(ChallengeSubmission)
class ChallengeSubmissionAdmin(admin.ModelAdmin):
    list_display = (
        'title',
        'challenge_title',
        'author_username',
        'is_winner',
        'is_highlighted',
        'submitted_at',
    )
    list_filter = ('is_winner', 'is_highlighted', 'participation__challenge')
    search_fields = (
        'title',
        'description',
        'participation__challenge__title',
        'participation__user__username',
    )
    readonly_fields = ('participation', 'submitted_at', 'updated_at')

    @admin.display(description='Challenge')
    def challenge_title(self, submission):
        return submission.participation.challenge.title

    @admin.display(description='Author')
    def author_username(self, submission):
        return submission.participation.user.username


@admin.register(ChallengeSubmissionFile)
class ChallengeSubmissionFileAdmin(admin.ModelAdmin):
    list_display = ('original_name', 'submission', 'file_size', 'is_shared', 'uploaded_at')
    list_filter = ('is_shared', 'uploaded_at')
    search_fields = ('original_name', 'submission__title')
    readonly_fields = (
        'submission',
        'file',
        'original_name',
        'content_type',
        'file_size',
        'uploaded_at',
    )


@admin.register(ChallengeComment)
class ChallengeCommentAdmin(admin.ModelAdmin):
    list_display = ('challenge', 'author', 'submission', 'created_at')
    list_filter = ('challenge', 'created_at')
    search_fields = ('body', 'challenge__title', 'author__username')
    readonly_fields = ('challenge', 'submission', 'author', 'created_at', 'updated_at')


@admin.register(ChallengeReport)
class ChallengeReportAdmin(admin.ModelAdmin):
    list_display = ('id', 'target_summary', 'reason', 'status', 'reporter', 'created_at')
    list_filter = ('status', 'reason', 'created_at')
    search_fields = (
        'reporter__username',
        'submission__title',
        'comment__body',
        'target_snapshot',
    )
    readonly_fields = (
        'reporter',
        'target_type',
        'target_id',
        'target_snapshot',
        'submission',
        'comment',
        'reason',
        'details',
        'created_at',
        'reviewed_by',
        'reviewed_at',
    )
    fields = (
        'reporter',
        'target_type',
        'target_id',
        'target_snapshot',
        'submission',
        'comment',
        'reason',
        'details',
        'status',
        'reviewed_by',
        'reviewed_at',
        'created_at',
    )

    @admin.display(description='Reported content')
    def target_summary(self, report):
        if report.submission_id:
            return report.submission.title
        if report.comment_id:
            return report.comment.body[:80]
        return report.target_snapshot[:100] or 'Content no longer available'

    def save_model(self, request, obj, form, change):
        if obj.status == 'open':
            obj.reviewed_by = None
            obj.reviewed_at = None
        else:
            obj.reviewed_by = request.user
            obj.reviewed_at = timezone.now()
        super().save_model(request, obj, form, change)
