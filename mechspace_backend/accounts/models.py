from django.conf import settings
from django.db import models


class UserProfile(models.Model):
    ACCOUNT_TYPE_CHOICES = [
        ('student', 'Student'),
        ('engineer', 'Engineer'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
    )
    account_type = models.CharField(
        max_length=10,
        choices=ACCOUNT_TYPE_CHOICES,
    )
    display_name = models.CharField(max_length=100, blank=True)
    headline = models.CharField(max_length=160, blank=True)
    bio = models.TextField(max_length=1000, blank=True)
    skills = models.JSONField(default=list, blank=True)
    interests = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.user.username} ({self.get_account_type_display()})'
