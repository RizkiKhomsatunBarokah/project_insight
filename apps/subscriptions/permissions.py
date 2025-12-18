from rest_framework import permissions
from rest_framework.exceptions import PermissionDenied
from .utils import check_subscription_access, is_subscription_active
from apps.users.models import Team
from apps.surveys.models import Survey, Question

class HasActiveSubscription(permissions.BasePermission):
    """
    Permission untuk memastikan team punya subscription aktif
    Blok semua akses (read & write) kalau expired.
    """
    message = "Subscription tidak aktif atau telah berakhir."

    def has_permission(self, request, view):
        user = request.user
        if not user.is_authenticated:
            return False

        # Ambil semua tim user (owner atau member)
        teams = Team.objects.filter(owner=user) | Team.objects.filter(teammember__user=user)
        teams = teams.distinct()

        # Jika semua tim user expired → tolak akses
        for team in teams:
            if is_subscription_active(team):
                return True  # ada minimal 1 tim aktif

        raise PermissionDenied(self.message)

    def has_object_permission(self, request, view, obj):
        team = getattr(obj, 'team', None)
        if not team:
            return False
        return is_subscription_active(team)

class HasActiveSubscriptionForWrite(permissions.BasePermission):
    #permisson khusu untuk write
    message = "Subscription telah berakhir. Hanya akses read_only yang di izinkan"

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        
        #untuk write method perlu cek subscription
        team_id = view.kwargs.get('team_id') or request.data.get('team')
        if not team_id and request.data.get('survey'):
            try:
                survey = Survey.objects.get(id=request.data['survey'])
                team_id = survey.team.id
            except Survey.DoesNotExist:
                return True
        
        if not team_id and request.data.get('question'):
            try:
                question = Question.objects.get(id=request.data['question'])
                team_id = question.survey.team.id
            except Question.DoesNotExist:
                return False
        
        if not team_id:
            return True
        
        try:
            team = Team.objects.get(id=team_id)
            return is_subscription_active(team)
        except Team.DoesNotExist:
            return False
    
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        
        team = getattr(obj, 'team', None)
        if not team:
            if hasattr(obj, 'survey'):
                team = obj.survey.team
            elif hasattr(obj, 'question'):
                team = obj.question.survey.team
            else:
                return False
                    
        return is_subscription_active(team)