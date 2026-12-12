from django.db.models.signals import post_delete, post_save, pre_save
from django.dispatch import receiver

from .models import CADModel


@receiver(pre_save, sender=CADModel)
def remember_replaced_cad_file(sender, instance, **kwargs):
    instance._previous_file_name = None
    if instance.pk:
        instance._previous_file_name = (
            sender.objects.filter(pk=instance.pk)
            .values_list('file', flat=True)
            .first()
        )


@receiver(post_save, sender=CADModel)
def remove_replaced_cad_file(sender, instance, **kwargs):
    previous_name = getattr(instance, '_previous_file_name', None)
    if previous_name and previous_name != instance.file.name:
        instance.file.storage.delete(previous_name)


@receiver(post_delete, sender=CADModel)
def remove_deleted_cad_file(sender, instance, **kwargs):
    if instance.file:
        instance.file.delete(save=False)
