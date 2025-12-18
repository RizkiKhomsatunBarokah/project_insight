from rest_framework import serializers, generics, status
from .models import User, Team, TeamMember, PasswordResetToken
from rest_framework.response import Response
from django.core.mail import send_mail

class RegisterSerializer(serializers.ModelSerializer):
    class Meta:
        model = User   #serializer ini berhubungan dengan model User
        fields = ["id", "username", "email", "password"]
        extra_kwargs = {"password": {"write_only":True}} #supaya password tdk ditampilkan ke client, cuma bisa di input dan tdk bisa dibaca dari API

    def create(self, validated_data): #data yang sudah dicek valid oleh serializer
        user = User(
            username=validated_data["username"], 
            email=validated_data["email"],
        ) 
        user.set_password(validated_data["password"]) #password akan di simpan dengan format hash (set_password)
        user.save()
        return user

class UserSerializer(serializers.ModelSerializer):  #menampilkan informasi user yang sudah ada
    class Meta:
        model = User
        fields = ["id", "username", "email", "is_active", "is_staff", "profile_image"]
        read_only_fields = ["id", "is_active", "is_staff"]  #fields yang hanya bisa di lihat tdk bisa diubah
    def update(self, instance, validated_data):
        if "profile_image" in validated_data and validated_data["profile_image"] == "":
            if instance.profile_image:
                instance.profile_image.delete(save=False)
            instance.profile_image = None
            validated_data.pop("profile_image")
        return super().update(instance, validated_data)

class ChangePasswordSerializer(serializers.Serializer):  #menggunakan Serializer karena tidk langsung terhubung ke database (custome)
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True)

class TeamSerializer(serializers.ModelSerializer):
    owner = serializers.StringRelatedField(read_only=True) #menampilkan string dari owner/user yang membuat team 
    class Meta:
        model = Team
        fields = ["id", "name_team", "owner"]
        read_only_fields = ["owner"]

class TeamMemberSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True) #menampilkan string dari user yang di inputkan 
    team = serializers.StringRelatedField(read_only=True) #menampilkan string dari team yang di inputkan

    #bisa menginputkan user_id dan akan di cek apakah id_user ada di database nanti di simpan di dalam kolom user(TeamMembers)
    user_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(), source="user", write_only=True, required=False
    )
    team_id = serializers.PrimaryKeyRelatedField(
        queryset=Team.objects.all(), source="team", write_only=True, required=False
    )

    class Meta:
        model = TeamMember
        fields = ["id", "team", "user", "role", "user_id", "team_id"]


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()
class ResetPasswordSerializer(serializers.Serializer):
    token = serializers.UUIDField()
    new_password = serializers.CharField()