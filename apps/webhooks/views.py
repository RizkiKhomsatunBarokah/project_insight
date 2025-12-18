from django.shortcuts import render
from rest_framework import viewsets, permissions
from rest_framework.exceptions import PermissionDenied
from .models import Webhook
from .serializers import WebhookSerializer
from apps.users.models import TeamMember, Team
from django.db.models import Q
from apps.subscriptions.utils import check_subscription_feature, is_subscription_active
from apps.subscriptions.permissions import HasActiveSubscription

def user_role_in_team(user, team):
    try:
        return TeamMember.objects.get(user=user, team=team).role
    except TeamMember.DoesNotExist:
        return None
    
class WebhookViewSet(viewsets.ModelViewSet):
    serializer_class = WebhookSerializer
    permission_classes = [permissions.IsAuthenticated, HasActiveSubscription]

    def get_queryset(self):
        user = self.request.user
        webhooks = Webhook.objects.filter(
            Q(team__owner=user)|Q(team__teammember__user=user)
        ).distinct()

        #filter hanya webhook dari team dengan subscription aktif
        active_webhooks = []
        for webhook in webhooks:
            if is_subscription_active(webhook.team):
                active_webhooks.append(webhook.id)
        
        return Webhook.objects.filter(id__in=active_webhooks)
    
    def list(self, request, *args, **kwargs):
        #overude list untuk memberikan notifikasi jika webhook tidak ditampikan karena expired
        team_id = request.query_params.get('team_id')

        if team_id:
            try:
                selected_team = Team.objects.get(id=team_id)
                is_member = (selected_team.owner == request.user or TeamMember.objects.filter(user=request.user, team=selected_team).exists())
                if is_member and not is_subscription_active(selected_team):
                    subscription = getattr(selected_team, 'subscription', None)
                    expires_text = ""
                    if subscription and subscription.expires_at:
                        expires_text = f" pada {subscription.expires_at.strftime('%d %B %Y')}"

                        raise PermissionDenied(
                            f"Paket subscription team '{selected_team.name_team}' telah berakhir{expires_text}. "
                            "Silakan perpanjang paket untuk mengakses webhook."
                        )
            except Team.DoesNotExist:
                pass
        return super().list(request, *args, **kwargs)

    def perform_create(self, serializer):
        team_id = self.request.data.get("team")
        if not team_id:
            raise PermissionDenied("Team wajib di isi")
        try:
            team = Team.objects.get(id=team_id)
        except Team.DoesNotExist:
            raise PermissionDenied("Team tidak ditemukan")
        
        check_subscription_feature(team, "api_webhook_access")
        
        role = user_role_in_team(self.request.user, team)
        if role not in ["manager", "integrator"]:
            raise PermissionDenied("Hanya manager atau API Integrator team yang bisa membuat webhook")
        
        serializer.save(team=team)
    
    def perform_update(self, serializer):
        webhook = self.get_object()
        role = user_role_in_team(self.request.user, webhook.team)
        if role not in ["manager", "integrator"]:
            raise PermissionDenied("Hanya manager atau API integrator team yang bisa melakukan perubahan")
        serializer.save()
    
    def perform_destroy(self, instance):
        role = user_role_in_team(self.request.user, instance.team)
        if role not in ["manager", "integrator"]:
            raise PermissionDenied("Hanya manager atau API integrator team yang bisa menghapus webhook")
        instance.delete()