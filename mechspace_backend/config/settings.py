"""
Django settings for config project.
"""

import os
import secrets
import sys
from pathlib import Path

import dj_database_url
from dotenv import load_dotenv
from django.core.exceptions import ImproperlyConfigured


# =========================================================
# BASE CONFIGURATION
# =========================================================

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / '.env')

TESTING = 'test' in sys.argv

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY')

if not SECRET_KEY:
    if TESTING:
        SECRET_KEY = secrets.token_urlsafe(50)
    else:
        raise ImproperlyConfigured(
            'Set DJANGO_SECRET_KEY in the process environment.'
        )

DEBUG = os.environ.get('DJANGO_DEBUG', '').strip().lower() in {
    '1', 'true', 'yes', 'on',
}


# =========================================================
# DATABASE CONFIGURATION
# =========================================================

DB_PASSWORD = os.environ.get('MECHSPACE_DB_PASSWORD', '')

if not TESTING and not os.environ.get('DATABASE_URL') and not DB_PASSWORD:
    raise ImproperlyConfigured(
        'Set MECHSPACE_DB_PASSWORD for local MySQL.'
    )


# =========================================================
# ALLOWED HOSTS
# =========================================================

ALLOWED_HOSTS = [
    host.strip()
    for host in os.environ.get(
        'MECHSPACE_ALLOWED_HOSTS',
        'localhost,127.0.0.1,mechspace-backend.onrender.com',
    ).split(',')
    if host.strip()
]


# =========================================================
# APPLICATIONS
# =========================================================

INSTALLED_APPS = [
    'corsheaders',

    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    'rest_framework',

    'accounts',
    'community',
    'challenges.apps.ChallengesConfig',
    'cad_library.apps.CADLibraryConfig',
    'projects.apps.ProjectsConfig',
    'engineering_community.apps.EngineeringCommunityConfig',
    'payments.apps.PaymentsConfig',
]


# =========================================================
# MIDDLEWARE
# =========================================================

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]


# =========================================================
# URL CONFIGURATION
# =========================================================

ROOT_URLCONF = 'config.urls'

WSGI_APPLICATION = 'config.wsgi.application'


# =========================================================
# TEMPLATES
# =========================================================

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]


# =========================================================
# DATABASES
# =========================================================

if TESTING:

    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': ':memory:',
        }
    }

elif os.environ.get('DATABASE_URL'):

    DATABASES = {
        'default': dj_database_url.config(
            default=os.environ.get('DATABASE_URL'),
            conn_max_age=600,
            ssl_require=True,
        )
    }

else:

    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.mysql',
            'NAME': os.environ.get('MECHSPACE_DB_NAME') or 'mechspace_db',
            'USER': os.environ.get('MECHSPACE_DB_USER') or 'mechspace_user',
            'PASSWORD': DB_PASSWORD,
            'HOST': os.environ.get('MECHSPACE_DB_HOST', 'localhost'),
            'PORT': os.environ.get('MECHSPACE_DB_PORT', '3306'),
        }
    }


# =========================================================
# PASSWORD VALIDATION
# =========================================================

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]


# =========================================================
# INTERNATIONALIZATION
# =========================================================

LANGUAGE_CODE = 'en-us'

TIME_ZONE = 'UTC'

USE_I18N = True

USE_TZ = True


# =========================================================
# STATIC AND MEDIA FILES
# =========================================================

STATIC_URL = 'static/'

STATIC_ROOT = BASE_DIR / 'staticfiles'

MEDIA_URL = '/media/'

MEDIA_ROOT = Path(
    os.environ.get(
        'MECHSPACE_MEDIA_ROOT',
        str(BASE_DIR / 'private_media'),
    )
)


# =========================================================
# CORS CONFIGURATION
# =========================================================

CORS_ALLOWED_ORIGINS = [
    'https://mechspace-frontend.onrender.com',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
]

CORS_ALLOW_CREDENTIALS = True


# =========================================================
# CSRF AND SESSION CONFIGURATION
# =========================================================

CSRF_TRUSTED_ORIGINS = [
    'https://mechspace-frontend.onrender.com',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
]

CSRF_COOKIE_SECURE = True

SESSION_COOKIE_SECURE = True

CSRF_COOKIE_SAMESITE = 'None'

SESSION_COOKIE_SAMESITE = 'None'

SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')


# =========================================================
# LOGIN CONFIGURATION
# =========================================================

LOGIN_REDIRECT_URL = '/'

LOGOUT_REDIRECT_URL = '/'


# =========================================================
# EMAIL CONFIGURATION
# =========================================================

EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'

MAILERS = {
    'default': {
        'BACKEND': 'django.core.mail.backends.console.EmailBackend',
    },
}


# =========================================================
# REST FRAMEWORK
# =========================================================

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework.authentication.SessionAuthentication',
    ],

    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],

    'DEFAULT_THROTTLE_RATES': {
        'login': '5/min',
        'qa_question': '5/hour',
        'qa_answer': '20/hour',
        'qa_report': '5/hour',
        'payment_initiation': '5/hour',
        'challenge_participation': '10/hour',
        'challenge_submission': '5/hour',
        'challenge_file': '15/hour',
        'challenge_comment': '30/hour',
        'challenge_reaction': '60/hour',
        'challenge_report': '5/hour',
        'community_group': '5/hour',
        'community_discussion': '20/hour',
        'community_reaction': '60/hour',
        'community_tutorial': '10/hour',
        'community_report': '5/hour',
    },
}


# =========================================================
# DEFAULT PRIMARY KEY
# =========================================================

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'


# =========================================================
# MPESA CONFIGURATION
# =========================================================

MPESA_ENVIRONMENT = os.environ.get(
    'MPESA_ENVIRONMENT',
    'sandbox',
).strip().lower()

MPESA_CONSUMER_KEY = os.environ.get(
    'MPESA_CONSUMER_KEY',
    '',
)

MPESA_CONSUMER_SECRET = os.environ.get(
    'MPESA_CONSUMER_SECRET',
    '',
)

MPESA_SHORTCODE = os.environ.get(
    'MPESA_SHORTCODE',
    '',
)

MPESA_PASSKEY = os.environ.get(
    'MPESA_PASSKEY',
    '',
)

MPESA_CALLBACK_URL = os.environ.get(
    'MPESA_CALLBACK_URL',
    '',
)