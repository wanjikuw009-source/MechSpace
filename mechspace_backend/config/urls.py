from django.contrib import admin
from django.urls import path, include

from accounts.views import (
    csrf_token,
    login_view,
    logout_view,
    current_user,
    register_view,
)

urlpatterns = [
    path('admin/', admin.site.urls),

    # CSRF protection
    path('api/csrf/', csrf_token, name='csrf-token'),

    # Authentication
    path('api/register/', register_view, name='register'),
    path('api/login/', login_view, name='login'),
    path('api/logout/', logout_view, name='logout'),
    path('api/user/', current_user, name='current-user'),

    # Member profile APIs
    path('api/', include('accounts.urls')),

    # Engineering community APIs
    path('api/', include('community.urls')),

    # Engineering challenges APIs
    path('api/', include('challenges.urls')),

    # CAD model library APIs
    path('api/', include('cad_library.urls')),

    # Project APIs
    path('api/', include('projects.urls')),

    # Sandbox payment APIs
    path('api/', include('payments.urls')),

    # Engineering community APIs
    path('api/', include('engineering_community.urls')),

    # Django REST Framework authentication
    path('api-auth/', include('rest_framework.urls')),
]