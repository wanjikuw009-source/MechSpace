from django.db.models.signals import post_delete
from django.dispatch import receiver

from .models import ChallengeSubmissionFile


@receiver(post_delete, sender=ChallengeSubmissionFile)
def remove_submission_file_from_storage(sender, instance, **kwargs):
    if instance.file:
        instance.file.delete(save=False)
