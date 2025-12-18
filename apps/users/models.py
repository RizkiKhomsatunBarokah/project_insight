from django.contrib.auth.models import AbstractUser
from django.db import models
import uuid
from django.utils import timezone
from datetime import timedelta

class User(AbstractUser):
    email = models.EmailField(unique=True)
    profile_image = models.ImageField(
        upload_to="profile_image/",
        null=True,
        blank=True
    )

    def __str__(self):
        return self.username

class Team(models.Model):
    name_team = models.CharField(max_length=150)
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name="owned_teams")

    def __str__(self):
        return self.name_team

class TeamMember(models.Model):
    ROLE_CHOICE = [
        ("owner", "Owner"),
        ("manager", "Manager"),
        ("integrator", "Integrator"),
    ]
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    team = models.ForeignKey(Team, on_delete=models.CASCADE)
    role = models.CharField(max_length=20, choices=ROLE_CHOICE)

    class Meta:
        unique_together = ("user", "team")  # user tidak bisa join tim sama 2x

    def __str__(self):
        return f"{self.user.username} - {self.role} @ {self.team.name_team}"
    
class PasswordResetToken(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    token = models.UUIDField(default=uuid.uuid4, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def is_valid(self):
        return self.created_at >= timezone.now() - timedelta(hours=1)
