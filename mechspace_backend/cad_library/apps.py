from django.apps import AppConfig


class CADLibraryConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'cad_library'

    def ready(self):
        from . import signals
