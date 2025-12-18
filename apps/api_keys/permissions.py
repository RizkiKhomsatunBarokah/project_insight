from rest_framework.permissions import BasePermission
from .models import APIKey

class HasAPIKeyOrIsAuthenticated(BasePermission):
    def has_permission(self, request, view):
        #jika user login (authenticated biasa)
        if request.user and request.user.is_authenticated:
            return True
        #jika menggunakan auth api key
        if hasattr(request, 'auth') and isinstance(request.auth, APIKey):
            return True
        return False

#hanya untuk autentikasi berbasis api
class IsAPIKeyAuthenticated(BasePermission):
    def has_permission(self, request, view):
        return isinstance(request.auth, APIKey)

#hanya user tertentu yang bisa mengelola apikey
class CanManageKeys(BasePermission):
    def has_permission(self, request, view):
        #jika belum login
        if not request.user or not request.user.is_authenticated:
            return False
        #jika mengakses menggunakan apikey
        if isinstance(request.auth, APIKey):
            return False
        return True
    
    #cek izin berdasarkan objek
    def has_object_permission(self, request, view, obj):
        from apps.users.models import TeamMember

        user = request.user #ambil user yang login
        team = obj.team #ambil team
        if team.owner == user:
            return True
        try:
            member = TeamMember.objects.get(user=user, team=team)
            return member.role in ['manager', 'integrator']
        except TeamMember.DoesNotExist:
            return False