from rest_framework import serializers

from .models import Calculation, DesignParameter, Project


class PublicProjectListSerializer(serializers.ModelSerializer):
    creator_username = serializers.CharField(
        source='owner.username',
        read_only=True,
    )
    creator_display_name = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = [
            'id',
            'name',
            'description',
            'project_type',
            'status',
            'created_at',
            'creator_display_name',
            'creator_username',
        ]

    def get_creator_display_name(self, project):
        profile = getattr(project.owner, 'profile', None)
        return (
            (profile.display_name if profile else '')
            or project.owner.get_full_name().strip()
            or project.owner.username
        )


class PublicCalculationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Calculation
        fields = [
            'id',
            'name',
            'calculation_type',
            'inputs',
            'results',
            'created_at',
        ]


class PublicDesignParameterSerializer(serializers.ModelSerializer):
    class Meta:
        model = DesignParameter
        fields = [
            'id',
            'name',
            'value',
            'unit',
            'description',
            'category',
            'updated_at',
        ]


class PublicProjectDetailSerializer(PublicProjectListSerializer):
    public_calculations = serializers.BooleanField(read_only=True)
    public_design_parameters = serializers.BooleanField(read_only=True)
    calculations = serializers.SerializerMethodField()
    design_parameters = serializers.SerializerMethodField()

    class Meta(PublicProjectListSerializer.Meta):
        fields = PublicProjectListSerializer.Meta.fields + [
            'public_calculations',
            'calculations',
            'public_design_parameters',
            'design_parameters',
        ]

    def get_calculations(self, project):
        if not project.public_calculations:
            return []
        calculations = project.calculations.order_by('-created_at', '-id')
        return PublicCalculationSerializer(calculations, many=True).data

    def get_design_parameters(self, project):
        if not project.public_design_parameters:
            return []
        parameters = project.design_parameters.order_by('name', 'id')
        return PublicDesignParameterSerializer(parameters, many=True).data
