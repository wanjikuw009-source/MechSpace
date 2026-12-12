from django.contrib import admin
from django.utils import timezone

from .models import Answer, Question, QuestionReport


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ('title', 'author', 'category', 'created_at')
    list_filter = ('category', 'created_at')
    search_fields = ('title', 'description', 'author__username')
    readonly_fields = ('created_at', 'updated_at', 'view_count')


@admin.register(Answer)
class AnswerAdmin(admin.ModelAdmin):
    list_display = ('question', 'author', 'created_at')
    search_fields = ('body', 'question__title', 'author__username')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(QuestionReport)
class QuestionReportAdmin(admin.ModelAdmin):
    list_display = ('id', 'target_summary', 'reason', 'status', 'reporter', 'created_at')
    list_filter = ('status', 'reason', 'created_at')
    search_fields = ('reporter__username', 'question__title', 'answer__body')
    readonly_fields = (
        'reporter',
        'target_type',
        'target_id',
        'target_snapshot',
        'question',
        'answer',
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
        'question',
        'answer',
        'reason',
        'details',
        'status',
        'reviewed_by',
        'reviewed_at',
        'created_at',
    )

    @admin.display(description='Reported content')
    def target_summary(self, obj):
        if obj.question_id:
            return obj.question.title
        if obj.answer_id:
            return f'Answer: {obj.answer.body[:80]}'
        return obj.target_snapshot[:100] or 'Content no longer available'

    def save_model(self, request, obj, form, change):
        if obj.status == 'open':
            obj.reviewed_by = None
            obj.reviewed_at = None
        else:
            obj.reviewed_by = request.user
            obj.reviewed_at = timezone.now()
        super().save_model(request, obj, form, change)
