from rest_framework.throttling import SimpleRateThrottle
from .models import APIKey

class APIKeyRateThrottle(SimpleRateThrottle):
    scope = 'api_key'

    def allow_request(self, request, view):
        # Simpan request supaya bisa dipakai di get_rate()
        self.request = request
        return super().allow_request(request, view)

    def get_cache_key(self, request, view):
        # Hanya throttle kalau pakai API Key
        if not isinstance(request.auth, APIKey):
            return None
        
        api_key = request.auth
        return f'throttle_api_key_{api_key.id}'
    
    def get_rate(self):
        # Cek dulu apakah request diset dan pakai API Key
        if not hasattr(self, "request") or not isinstance(self.request.auth, APIKey):
            return '100/hour'
        
        api_key = self.request.auth
        team = api_key.team

        try:
            subscription = team.subscription
            plan_name = subscription.plan.lower()
        except AttributeError:
            plan_name = 'free'

        plan_rates = {
            'free': '100/hour',
            'starter': '100/hour',
            'pro': '1000/hour',
            'enterprise': '10000/hour',
        }

        return plan_rates.get(plan_name, '100/hour')
