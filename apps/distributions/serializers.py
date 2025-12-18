from rest_framework import serializers
from .models import SurveyDistribution, DistributionRespondent
from apps.surveys.models import Survey
from apps.respondents.models import Respondent
from apps.surveys.serializers import SurveySerializer
from apps.respondents.serializers import RespondentSerializer


class DistributionRespondentSerializer(serializers.ModelSerializer):
    respondent = RespondentSerializer(read_only=True)
    link = serializers.SerializerMethodField()
    
    class Meta:
        model = DistributionRespondent
        fields = ['id', 'respondent', 'token', 'status', 'sent_at', 'link']
    
    def get_link(self, obj):
        return obj.get_link()


class SurveyDistributionSerializer(serializers.ModelSerializer):
    survey = SurveySerializer(read_only=True)

    survey_id = serializers.PrimaryKeyRelatedField(
        queryset=Survey.objects.filter(distribution_type="private"),
        source="survey",
        write_only=True
    )
    
    # Untuk input saat create 
    respondents = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
        allow_empty=True
    )
    
    # Untuk tampilkan detail respondents
    respondent_details = DistributionRespondentSerializer(
        source='distributionrespondent_set',
        many=True,
        read_only=True
    )
    
    respondent_count = serializers.SerializerMethodField()

    class Meta:
        model = SurveyDistribution
        fields = [
            "id",
            "survey",
            "survey_id",
            "respondents",  # untuk input
            "respondent_details",  # untuk output
            "respondent_count",
            "schedule_date",
            "status",
            "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]

    def get_respondent_count(self, obj):
        return obj.respondents.count()
    
    def validate_survey_id(self, value):
        """Validasi bahwa survey harus aktif"""
        if not value.is_active():
            raise serializers.ValidationError(
                f"Survey '{value.title}' tidak aktif. Status: {value.get_status()}. "
                "Hanya survey dengan status 'active' yang dapat didistribusikan."
            )
        return value
    
    def create(self, validated_data):
        # Ambil respondent_ids dari validated_data
        respondent_ids = validated_data.pop('respondents', [])
        
        # Buat distribution dulu
        distribution = SurveyDistribution.objects.create(**validated_data)
        
        #Tambahkan respondents secara manual
        if respondent_ids:
            # Cara 1: Pakai .add() satu per satu (lebih aman)
            for resp_id in respondent_ids:
                try:
                    respondent = Respondent.objects.get(id=resp_id)
                    distribution.respondents.add(respondent)
                except Respondent.DoesNotExist:
                    pass
        
        return distribution
    
    def update(self, instance, validated_data):
        # Ambil respondent_ids kalau ada
        respondent_ids = validated_data.pop('respondents', None)
        
        # Update field lainnya
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        
        # Update respondents kalau ada
        if respondent_ids is not None:
            instance.respondents.set(respondent_ids)
        
        return instance