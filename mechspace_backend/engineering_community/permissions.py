from .models import GroupMembership


def is_group_moderator(group, user):
    if not user or not user.is_authenticated:
        return False
    return (
        group.owner_id == user.pk
        or GroupMembership.objects.filter(
            group=group,
            user=user,
            status='approved',
            role='admin',
        ).exists()
    )


def can_access_group(group, user):
    if group.visibility == 'public':
        return True
    if not user or not user.is_authenticated:
        return False
    if group.owner_id == user.pk:
        return True
    return GroupMembership.objects.filter(
        group=group,
        user=user,
        status='approved',
    ).exists()
