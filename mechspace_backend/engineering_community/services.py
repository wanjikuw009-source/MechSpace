from django.utils import timezone

from .models import Activity, Notification


def record_activity(actor, kind, **target):
    activity, created = Activity.objects.get_or_create(
        **target,
        defaults={'actor': actor, 'kind': kind},
    )
    if not created and (activity.actor_id != actor.pk or activity.kind != kind):
        activity.actor = actor
        activity.kind = kind
        activity.created_at = timezone.now()
        activity.save(update_fields=('actor', 'kind', 'created_at'))
    return activity


def remove_activity(**target):
    Activity.objects.filter(**target).delete()


def create_notification(recipient, actor, kind, target_type, target_id, url):
    if actor is not None and recipient.pk == actor.pk:
        return None
    notification, _created = Notification.objects.get_or_create(
        recipient=recipient,
        actor=actor,
        kind=kind,
        target_type=target_type,
        target_id=target_id,
        defaults={'target_url': url},
    )
    return notification
