import json

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import JsonResponse

from django.views.decorators.csrf import (
    csrf_protect,
    ensure_csrf_cookie,
    get_token,
)

from django.views.decorators.http import require_POST

from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .constants import RESERVED_PUBLIC_REGISTRATION_USERNAMES
from .models import UserProfile

User = get_user_model()


def _validate_user_field(field_name, value):
    try:
        User._meta.get_field(field_name).clean(value, None)
    except ValidationError as error:
        return error.messages
    return []

@ensure_csrf_cookie
def csrf_token(request):
    response = JsonResponse({
        'detail': 'CSRF cookie set',
        'csrfToken': get_token(request),
    })
    response['Cache-Control'] = 'no-store'
    return response


@require_POST
@csrf_protect
def register_view(request):
    if request.user.is_authenticated:
        return JsonResponse(
            {'detail': 'Sign out before creating another account.'},
            status=403,
        )

    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {'detail': 'Invalid request data.'},
            status=400,
        )

    if not isinstance(data, dict):
        return JsonResponse(
            {'detail': 'Registration data must be an object.'},
            status=400,
        )

    errors = {}
    values = {}

    for field in ('first_name', 'last_name', 'username', 'email'):
        value = data.get(field)

        if not isinstance(value, str):
            errors[field] = ['This field is required.']
            continue

        value = value.strip()
        if not value:
            errors[field] = ['This field is required.']
            continue

        values[field] = value
        field_errors = _validate_user_field(field, value)
        if field_errors:
            errors[field] = field_errors

    username = values.get('username')
    if username:
        if username.casefold() in RESERVED_PUBLIC_REGISTRATION_USERNAMES:
            errors['username'] = [
                'This username is reserved for MechSpace demonstration content.'
            ]
        elif User.objects.filter(username__iexact=username).exists():
            errors['username'] = ['A user with this username already exists.']

    email = values.get('email')

    password = data.get('password')
    confirm_password = data.get('confirm_password')

    if not isinstance(password, str) or not password:
        errors['password'] = ['This field is required.']
    if not isinstance(confirm_password, str) or not confirm_password:
        errors['confirm_password'] = ['This field is required.']
    elif isinstance(password, str) and password != confirm_password:
        errors['confirm_password'] = ['Passwords do not match.']

    account_type = data.get('account_type')
    valid_account_types = {
        choice[0] for choice in UserProfile.ACCOUNT_TYPE_CHOICES
    }
    if not isinstance(account_type, str) or account_type not in valid_account_types:
        errors['account_type'] = ['Select Student or Engineer.']

    if isinstance(password, str) and password:
        candidate_user = User(
            username=username or '',
            email=email or '',
            first_name=values.get('first_name', ''),
            last_name=values.get('last_name', ''),
        )
        try:
            validate_password(password, user=candidate_user)
        except ValidationError as error:
            errors['password'] = error.messages

    if errors:
        return JsonResponse(errors, status=400)

    try:
        with transaction.atomic():
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                first_name=values['first_name'],
                last_name=values['last_name'],
            )
            UserProfile.objects.create(
                user=user,
                account_type=account_type,
            )
    except IntegrityError:
        return JsonResponse(
            {'username': ['A user with this username already exists.']},
            status=400,
        )

    return JsonResponse(
        {'detail': 'Registration successful.'},
        status=201,
    )


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'

    def post(self, request):
        data = request.data
        if not isinstance(data, dict):
            return Response(
                {'detail': 'Invalid request data.'},
                status=400,
            )

        username = data.get('username')
        password = data.get('password')
        if not isinstance(username, str) or not isinstance(password, str):
            return Response(
                {'detail': 'Invalid username or password.'},
                status=400,
            )

        user = authenticate(
            request._request,
            username=username,
            password=password,
        )

        if user is None:
            return Response(
                {'detail': 'Invalid username or password.'},
                status=400,
            )

        login(request._request, user)
        return Response({
            'detail': 'Login successful',
            'username': user.username,
        })


login_view = csrf_protect(LoginView.as_view())


@require_POST
@csrf_protect
def logout_view(request):
    logout(request)

    return JsonResponse({
        'detail': 'Logout successful'
    })


def current_user(request):
    if request.user.is_authenticated:
        return JsonResponse({
            'authenticated': True,
            'username': request.user.username
        })

    return JsonResponse({
        'authenticated': False
    })