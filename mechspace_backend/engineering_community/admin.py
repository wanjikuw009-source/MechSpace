from django.contrib import admin
from django.utils import timezone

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


@admin.register(EngineeringGroup)
class EngineeringGroupAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'visibility', 'owner', 'created_at')
    list_filter = ('category', 'visibility', 'created_at')
    search_fields = ('name', 'description', 'owner__username')
    readonly_fields = ('owner', 'created_at', 'updated_at')


@admin.register(GroupMembership)
class GroupMembershipAdmin(admin.ModelAdmin):
    list_display = ('group', 'user', 'status', 'role', 'joined_at')
    list_filter = ('status', 'role', 'group')
    search_fields = ('group__name', 'user__username')
    readonly_fields = ('joined_at',)


@admin.register(Discussion)
class DiscussionAdmin(admin.ModelAdmin):
    list_display = ('title', 'group', 'author', 'created_at')
    list_filter = ('group', 'created_at')
    search_fields = ('title', 'body', 'author__username', 'group__name')
    readonly_fields = ('author', 'created_at', 'updated_at')


@admin.register(DiscussionReply)
class DiscussionReplyAdmin(admin.ModelAdmin):
    list_display = ('discussion', 'author', 'created_at')
    search_fields = ('body', 'author__username', 'discussion__title')
    readonly_fields = ('author', 'created_at', 'updated_at')


@admin.register(Tutorial)
class TutorialAdmin(admin.ModelAdmin):
    list_display = ('title', 'author', 'category', 'publication_status', 'created_at')
    list_filter = ('category', 'publication_status', 'created_at')
    search_fields = ('title', 'description', 'content', 'author__username')
    readonly_fields = ('author', 'created_at', 'updated_at')


@admin.register(ContentReport)
class ContentReportAdmin(admin.ModelAdmin):
    list_display = ('id', 'target_type', 'target_summary', 'reason', 'status', 'reporter', 'created_at')
    list_filter = ('target_type', 'reason', 'status', 'created_at')
    search_fields = ('reporter__username', 'target_snapshot', 'details')
    readonly_fields = (
        'reporter',
        'target_type',
        'target_id',
        'target_snapshot',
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
        'reason',
        'details',
        'status',
        'reviewed_by',
        'reviewed_at',
        'created_at',
    )

    @admin.display(description='Reported content')
    def target_summary(self, report):
        return report.target_snapshot[:100] or 'Content no longer available'

    def save_model(self, request, obj, form, change):
        if obj.status == 'open':
            obj.reviewed_by = None
            obj.reviewed_at = None
        else:
            obj.reviewed_by = request.user
            obj.reviewed_at = timezone.now()
        super().save_model(request, obj, form, change)


admin.site.register(DiscussionReaction)
admin.site.register(TutorialLike)
admin.site.register(Activity)
admin.site.register(Notification)
