from rest_framework import serializers
from .models import Respondent

class RespondentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Respondent
        fields = ["id", "team", "name", "email", "phone", "created_at"]
        read_only_fields = ["id", "created_at"]