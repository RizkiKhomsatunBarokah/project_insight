from django.db import models
import uuid
import secrets
import hashlib
from apps.users.models import Team, User

class APIKey(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    team = models.ForeignKey(Team, on_delete=models.CASCADE, related_name="api_keys")
    name = models.CharField(max_length=100)
    key_prefix = models.CharField(max_length=12, db_index=True)
    key_hash = models.CharField(max_length=64)
    is_active = models.BooleanField(default=True)
    last_used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name="created_api_keys")

    class Meta:
        ordering = ['-created_at'] #di urutkan berdasarkan waktu pembuatan terbaru
        verbose_name = "API Key" #nama tunggal model di admin panel
        verbose_name_plural = "API Keys" #nama jamal di admin panel
    
    #representasi string saat objek ditampilkan
    def __str__(self):
        return f"{self.team.name_team} - {self.name} ({self.key_prefix}...)"
    
    @staticmethod
    def generate_key():
        random_part = secrets.token_urlsafe(32) #membuat string acak panjang dan aman
        return f"ins_live_{random_part}" #menambahkan prefix ins_live
    
    #metode statis untuk menghasilkan hash dari key
    @staticmethod
    def hash_key(key: str) -> str: 
        return hashlib.sha256(key.encode()).hexdigest() #hash menggunakan SHA-256 dan ubah ke heksadesimal
    
    #method untuk memverifikasi apakah key cocok dengan yang ada di database
    def verify_key(self, key: str) -> bool:
        return self.key_hash == self.hash_key(key)