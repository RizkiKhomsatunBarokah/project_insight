from rest_framework import generics, viewsets, permissions, status
from rest_framework.response import Response
from .models import User, Team, TeamMember, PasswordResetToken
from rest_framework.permissions import IsAuthenticated, IsAdminUser, AllowAny
from .serializers import RegisterSerializer, UserSerializer, ChangePasswordSerializer,TeamSerializer, TeamMemberSerializer, ForgotPasswordSerializer, ResetPasswordSerializer
from django.db.models import Q
from rest_framework.exceptions import PermissionDenied, ValidationError
from apps.subscriptions.utils import get_subscription_rules
from django.core.mail import send_mail
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import authenticate
from rest_framework import serializers


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        username = attrs.get('username')
        password = attrs.get('password')
        
        # Cek apakah username ada di database
        try:
            user = User.objects.get(username=username)
            # Username ada, cek password
            authenticated_user = authenticate(username=username, password=password)
            if authenticated_user is None:
                raise serializers.ValidationError({
                    "detail": "Password anda salah",
                    "error_type": "password"
                })
        except User.DoesNotExist:
            raise serializers.ValidationError({
                "detail": "Username tidak ditemukan",
                "error_type": "username"
            })
        
        # Jika valid, lanjutkan proses normal
        return super().validate(attrs)

class CustomLoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

#register akun baru
class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer #menentukan class serializer yang akan digunakan
    permission_classes = [AllowAny]
    authentication_classes = []

#profile API (lihat dan update profile sendiri)
class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes=[permissions.IsAuthenticated] #izin diberikan ke user yang sudah login

    def get_object(self): #mengambil data user yang sedang login
        return self.request.user

#ubah password API
class ChangePasswordView(generics.UpdateAPIView):
    serializer_class=ChangePasswordSerializer 
    permission_classes=[permissions.IsAuthenticated]

    def get_object(self): #mengambil data user yang sedang login
        return self.request.user
    
    def update(self, request, *args, **kwargs): 
        user = self.get_object()
        serializer = self.get_serializer(data=request.data) #menggunakan serializer class

        #pengecekan serializer
        if serializer.is_valid():
            #jika old password tidak sama dengan password yang lama maka akan dikasih tau
            if not user.check_password(serializer.validated_data["old_password"]): 
                return Response({"old_password": "Wrong Password"}, status = status.HTTP_400_BAD_REQUEST)
            user.set_password(serializer.validated_data["new_password"]) #mengubah password baru ke bentuk hash
            user.save()
            return Response({"status": "Password update successfully"}) #jika berhasil maka akan ditampilkan sukses
        #jika tidak valid maka akan eror
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

class TeamViewSet(viewsets.ModelViewSet):
    queryset = Team.objects.all()
    serializer_class = TeamSerializer
    permission_classes=[permissions.IsAuthenticated]

    def get_queryset(self): # mengambil semua data yang hanya punya owner itu
        user = self.request.user
        return Team.objects.filter(
            Q(owner=user) | Q(teammember__user=user)
        ).distinct()
    
    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

class TeamMemberViewSet(viewsets.ModelViewSet):
    queryset = TeamMember.objects.all()
    serializer_class = TeamMemberSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self): 
        user = self.request.user
        return TeamMember.objects.filter(  #mengabil semua data dari team member dengan filter 
            Q(team__owner=user) | Q(team__teammember__user=user) #filter data jika user adalah owner tim atau anggota tim
        ).distinct() #supaya hasil query tidak ada duplikasi
    
    def get_object(self):
        obj = super().get_object() #ambil objek dari queryset sesuai pk/id
        if self.action in ["update", "partial_update", "destroy"]: #partial_update(ubah filed tertentu), destroy (hapus)
            if obj.team.owner != self.request.user:  #jika user yang mengakses obj bukan owner maka akan muncul pesan
                raise PermissionDenied("hanya owner team yang dapat mengakses halaman ini")
        return obj
       
    def perform_create(self, serializer):
        team = serializer.validated_data["team"] #ngambil object team yang udah di validasi sama serializer apakah team itu apa engga
        if team.owner != self.request.user: #jika user yang login bukan owner dari team maka engga bisa
            raise PermissionDenied("kamu bukan owner team ini")
        
        rules = get_subscription_rules(team)
        max_members = rules.get("max_team_members")

        current_members = TeamMember.objects.filter(team=team).count()

        if max_members is not None and current_members >= max_members:
            raise ValidationError(
                {"detail": f"Tim ini sudah mencapai batas {max_members} anggota sesuai paket"}
            )
        serializer.save()
    
    def perform_update(self, serializer):
        team = serializer.instance.team #mengambil data team dari database yang lama (database)
        if team.owner != self.request.user: #jika user yang login bukan owner dari team maka muncul denied
            raise PermissionDenied("hanya owner team yang bisa melakukan perubahan")
        serializer.save()
    
    def perform_destroy(self, instance): 
        if instance.team.owner != self.request.user: ## cek apakah user login adalah owner dari tim tempat TeamMember ini berada
            raise PermissionDenied("hanya owner team yang bisa menghapus team")
        instance.delete() ## kalau user login adalah owner tim, hapus data TeamMember dari database

class ForgotPasswordView(generics.GenericAPIView):
    serializer_class = ForgotPasswordSerializer
    permission_classes = [AllowAny]
    authentication_classes = []

    def post (self,request):
        serializers = self.get_serializer(data=request.data)
        serializers.is_valid(raise_exception=True)
        email = serializers.validated_data["email"]
        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response({"detail": "email tidak ditemukan"}, status=404)
        
        token = PasswordResetToken.objects.create(user=user)
        reset_url = f"http://localhost:3000/reset-password/{token.token}/"

        send_mail(
            subject="Reset Password",
            message=f"Klik link ini untuk melakukan reset password: {reset_url}",
            from_email= "noreply@insight.com",
            recipient_list=[user.email],
        )
        return Response ({"detail": "Link Reset password sudah dikirim ke email"})

class ResetPasswordView(generics.GenericAPIView):
    serializer_class = ResetPasswordSerializer
    permission_classes = []
    authentication_classes = []
    
    def post (self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data["token"]
        new_password = serializer.validated_data["new_password"]
        try:
            prt = PasswordResetToken.objects.get(token=token)
        except PasswordResetToken.DoesNotExist:
            return Response({"detail": "Token tidak valid"}, status=400)
        
        if not prt.is_valid():
            return Response({"detail": "Token sudah kadaluarsa"}, status=400)
        
        user = prt.user
        user.set_password(new_password)
        user.save()
        prt.delete()

        return Response({"detail": "Password anda berhasil direset"})