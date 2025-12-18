from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from django.db.models import Q
from .models import APIKey
from .serializers import APIKeySerializer, APIKeyCreateSerializer
from .permissions import CanManageKeys
from apps.users.models import TeamMember, Team
from apps.subscriptions.utils import check_subscription_feature, is_subscription_active

class APIKeyViewSet(viewsets.ModelViewSet):
    serializer_class = APIKeySerializer
    permission_classes = [IsAuthenticated, CanManageKeys]

    def get_queryset(self):
        user = self.request.user
        owned_teams = Q(team__owner=user)
        member_teams = Q(
            team__teammember__user = user,
            team__teammember__role__in=['manager', 'integrator']
        )
        api_keys = APIKey.objects.filter(owned_teams | member_teams).distinct()

        #filter hanya api keys dari team dengan subscription tim aktif
        active_api_keys = []
        for api_key in api_keys:
            if is_subscription_active(api_key.team):
                active_api_keys.append(api_key.id)
        return APIKey.objects.filter(id__in=active_api_keys)
    
    def list(self, request, *args, **kwargs):
        #list untuk memberikan notifikasi jika API Keys tidak ditampilkan karena expired
        team_id = request.query_params.get('team_id')

        if team_id:
            try:
                selected_team = Team.objects.get(id=team_id)
                is_member = (
                    selected_team.owner == request.user or 
                    TeamMember.objects.filter(
                        user=request.user, 
                        team=selected_team,
                        role__in=['manager', 'integrator']
                    ).exists()
                )
                
                if is_member and not is_subscription_active(selected_team):
                    subscription = getattr(selected_team, 'subscription', None)
                    expires_text = ""
                    if subscription and subscription.expires_at:
                        expires_text = f" pada {subscription.expires_at.strftime('%d %B %Y')}"

                    raise PermissionDenied(
                        f"Paket subscription team '{selected_team.name_team}' telah berakhir{expires_text}. "
                        "Silakan perpanjang paket untuk mengakses API Keys."
                    )
            except Team.DoesNotExist:
                pass
        
        return super().list(request, *args, **kwargs)
    
    def retrieve(self, request, *args, **kwargs):
        #retrieve untuk cek subscription sebelum tampilkan detail
        instance = self.get_object()
        
        if not is_subscription_active(instance.team):
            subscription = getattr(instance.team, 'subscription', None)
            expires_text = ""
            if subscription and subscription.expires_at:
                expires_text = f" pada {subscription.expires_at.strftime('%d %B %Y')}"
            
            raise PermissionDenied(
                f"Subscription team '{instance.team.name_team}' telah berakhir{expires_text}. "
                "Silakan perpanjang subscription untuk mengakses API Key ini."
            )
        
        serializer = self.get_serializer(instance)
        return Response(serializer.data)
    
    def get_serializer_class(self):
        if self.action == 'create':
            return APIKeyCreateSerializer
        return APIKeySerializer
    
    def create(self, request, *args, **kwargs):
        serializer = APIKeyCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        team = serializer.validated_data['team']
        name = serializer.validated_data['name']

        #cek subscription aktif dan feature access
        if not is_subscription_active(team):
            subscription = getattr(team, 'subscription', None)
            expires_text = ""
            if subscription and subscription.expires_at:
                expires_text = f" pada {subscription.expires_at.strftime('%d %B %Y')}"
            
            raise PermissionDenied(
                f"Subscription team '{team.name_team}' telah berakhir{expires_text}. "
                "Silakan perpanjang subscription untuk membuat API Key baru."
            )

        check_subscription_feature(team, "api_webhook_access")

        self._check_team_permission(request.user, team)

        raw_key = APIKey.generate_key()
        key_hash = APIKey.hash_key(raw_key)
        key_prefix = raw_key[:12]

        api_key = APIKey.objects.create(
            team=team,
            name=name,
            key_prefix=key_prefix,
            key_hash=key_hash,
            created_by = request.user
        )

        response_serializer = APIKeySerializer(api_key)
        return Response({
            **response_serializer.data,
            'key': raw_key,
            'warning': 'save this key securely. you will not be able to see it again'
        }, status= status.HTTP_201_CREATED)
    
    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        #cek subscription aktif
        if not is_subscription_active(instance.team):
            subscription = getattr(instance.team, 'subscription', None)
            expires_text = ""
            if subscription and subscription.expires_at:
                expires_text = f" pada {subscription.expires_at.strftime('%d %B %Y')}"
            
            raise PermissionDenied(
                f"Subscription team '{instance.team.name_team}' telah berakhir{expires_text}. "
                "Silakan perpanjang subscription untuk mengelola API Key."
            )
        self._check_team_permission(request.user, instance.team)

        key_prefix = instance.key_prefix
        team_name = instance.team.name_team

        self.perform_destroy(instance)

        return Response({
            'detail': f'API Key {key_prefix}... for team "{team_name}" has been deleted permanently'
        }, status=status.HTTP_204_NO_CONTENT)
    
    @action(detail=True, methods=['post'])
    def revoke(self,request, pk=None):
        api_key = self.get_object()

        #cek subscription aktif
        if not is_subscription_active(api_key.team):
            subscription = getattr(api_key.team, 'subscription', None)
            expires_text = ""
            if subscription and subscription.expires_at:
                expires_text = f" pada {subscription.expires_at.strftime('%d %B %Y')}"
            
            raise PermissionDenied(
                f"Subscription team '{api_key.team.name_team}' telah berakhir{expires_text}. "
                "Silakan perpanjang subscription untuk mengelola API Key."
            )
        self._check_team_permission(request.user, api_key.team)

        if not api_key.is_active:
            return Response({
                'detail': 'this API Key is already revoked'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        api_key.is_active = False
        api_key.save(update_fields=['is_active'])

        return Response({
            'detail': f'API Key {api_key.key_prefix}... has been revoked',
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def activate(self, request, pk=None):
        api_key = self.get_object()

        #cek subscription aktif
        if not is_subscription_active(api_key.team):
            subscription = getattr(api_key.team, 'subscription', None)
            expires_text = ""
            if subscription and subscription.expires_at:
                expires_text = f" pada {subscription.expires_at.strftime('%d %B %Y')}"
            
            raise PermissionDenied(
                f"Subscription team '{api_key.team.name_team}' telah berakhir{expires_text}. "
                "Silakan perpanjang subscription untuk mengaktifkan API Key."
            )
        self._check_team_permission(request.user, api_key.team)

        if api_key.is_active:
            return Response({
                'detail': 'API Key aktif'
            },status=status.HTTP_400_BAD_REQUEST)
        
        api_key.is_active = True
        api_key.save(update_fields=['is_active'])
        return Response({
            'detail': f'API Key {api_key.key_prefix}... has been reactivated'
        }, status=status.HTTP_200_OK)
    
    def _check_team_permission(self, user, team):
        if team.owner == user:
            return True
        
        try:
            member = TeamMember.objects.get(user=user, team=team)
            if member.role in ['manager', 'integrator']:
                return True
        except TeamMember.DoesNotExist:
            pass

        raise PermissionDenied("Anda tidak memiliki akses untuk mengatur api key")