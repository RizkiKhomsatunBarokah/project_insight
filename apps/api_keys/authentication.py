from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from django.utils import timezone
from .models import APIKey

class APIKeyAuthentication(BaseAuthentication):
    keyword = 'Bearer' #kata kunci yang akan digunakan di bearer token

    def authenticate(self, request):
        auth_header = request.META.get('HTTP_AUTHORIZATION', '') #mengambil nilai header authorization dari request

        if not auth_header.startswith(f'{self.keyword} ins_'): #cek apakah dimulai dengan Bearer ins_
            return None
        
        try:
            key = auth_header.split(' ')[1] #pisahka header, yang di ambil yaitu bagian kedua (api-key)
        except IndexError:
            raise AuthenticationFailed('Invalid API key format. Expected: Bearer ins_live_xxxxx')
        
        if not key.startswith('ins_live_'):
            raise AuthenticationFailed('Invalid API key format. Key must start with ins_live_')
        
        key_prefix = key [:12] #ambil 12 karakter utama sbgai prefix
        try:
            #mengambil data apikey dari database
            api_key = APIKey.objects.select_related('team', 'team__owner', 'team__subscription').get( 
                key_prefix=key_prefix,
                is_active = True
            )
        except APIKey.DoesNotExist:
            raise AuthenticationFailed('Invalid or Inactive API Key')
        
        #jika apikey tidak cocok dengan yang terenkripsi di database
        if not api_key.verify_key(key):
            raise AuthenticationFailed('invalid API Key')
        
        #api key tidak bisa digunakan jika subscription expired
        subscription = getattr(api_key.team, 'subscription', None)
        if subscription:
            #cek apakah subscription expired
            if subscription.expires_at and timezone.now() > subscription.expires_at:
                raise AuthenticationFailed(
                    f'API Key tidak dapat digunakan. Subscription team telah berakhir pada '
                    f'{subscription.expires_at.strftime("%d %B %Y")}. '
                    f'Silakan perpanjang subscription.'
                )
            
            #cek apakah subscription tidak aktif
            if not subscription.active:
                raise AuthenticationFailed(
                    'API Key tidak dapat digunakan. Subscription team tidak aktif'
                )
        
        api_key.last_used_at = timezone.now() #update waktu terakhir key digunakan
        api_key.save(update_fields=['last_used_at']) #simpan perubahan di field last_used_at

        request.api_key_team = api_key.team #simpan informasi tim pemilik key ke dalam request
        return (api_key.team.owner, api_key)