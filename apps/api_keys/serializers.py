from rest_framework import serializers
from .models import APIKey
from apps.users.models import Team

class APIKeySerializer(serializers.ModelSerializer):
    team_name = serializers.CharField(source='team.name_team', read_only=True)
    created_by_email = serializers.EmailField(source='created_by.email', read_only=True)

    class Meta:
        model = APIKey
        fields = [
            'id',
            'team',
            'team_name',
            'name',
            'key_prefix',
            'is_active',
            'last_used_at',
            'created_at',
            'created_by',
            'created_by_email'
        ]
        read_only_fields = ['id', 'key_prefix','last_used_at', 'created_at', 'created_by' ]

class APIKeyCreateSerializer(serializers.Serializer):
    team = serializers.PrimaryKeyRelatedField(queryset=Team.objects.all())
    name = serializers.CharField(max_length=100)

    def validate_name(self, value):
        if not value.strip():
            raise serializers.ValidationError("nama tidak ditemukan")
        return value.strip()