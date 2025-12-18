from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.decorators import action, api_view, permission_classes
from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings
from django.db.models import Q
from .models import SurveyDistribution, DistributionRespondent
from .serializers import SurveyDistributionSerializer
from apps.surveys.models import Survey
from apps.surveys.serializers import SurveyRespondentSerializer
from apps.responses.models import SurveyResponse, Answer, AnswerOption
from apps.surveys.models import Question, Option
from apps.subscriptions.utils import get_subscription_rules
from apps.webhooks.models import Webhook
from apps.webhooks.utils import send_webhook
from apps.users.models import TeamMember
from apps.api_keys.authentication import APIKeyAuthentication
from apps.api_keys.permissions import HasAPIKeyOrIsAuthenticated
from apps.api_keys.models import APIKey
from apps.api_keys.throttling import APIKeyRateThrottle
from rest_framework.authentication import SessionAuthentication, BasicAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication
from apps.subscriptions.permissions import HasActiveSubscription, HasActiveSubscriptionForWrite
from django.utils import timezone
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests


def user_role_in_team(user, team):
    """Helper untuk cek role user di team"""
    if team.owner == user:
        return 'owner'
    
    try:
        member = TeamMember.objects.get(user=user, team=team)
        return member.role
    except TeamMember.DoesNotExist:
        return None
    

def get_team_from_api_key(request):
    if isinstance(request.auth, APIKey):
        return getattr(request, "api_key_team", None)
    return None


def send_survey_invitation(dist_respondent):
    """Kirim email ke 1 respondent"""
    if not dist_respondent.respondent or not dist_respondent.respondent.email:
        return False
    
    link = dist_respondent.get_link()
    try:
        send_mail(
            subject=f"Undangan Survey: {dist_respondent.distribution.survey.title}",
            message=f"Hallo {dist_respondent.respondent.name}, \n\n"
                    f"Anda di undang untuk mengisi survey '{dist_respondent.distribution.survey.title}'.\n\n"
                    f"Klik link berikut untuk mengisi:\n{link}",
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[dist_respondent.respondent.email],
            fail_silently=False,
        )
        return True
    except Exception as e:
        print(f"Error Sending Email: {e}")
        return False

@api_view(['POST'])
@permission_classes([])
def verify_survey_with_google(request, token):
    """Verify email menggunakan Google Sign-In"""
    google_token = request.data.get('google_token')
    
    if not google_token:
        return Response({
            "detail": "Google token harus diisi",
            "error_code": "GOOGLE_TOKEN_REQUIRED"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        dist_respondent = DistributionRespondent.objects.select_related(
            'distribution', 'distribution__survey', 'respondent'
        ).get(token=token)
    except DistributionRespondent.DoesNotExist:
        return Response({
            "detail": "Link survey tidak valid",
            "error_code": "INVALID_TOKEN"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Verifikasi Google Token
    try:
        # ✅ Tambahkan logging untuk debugging
        print(f"🔍 Verifying Google token...")
        print(f"📧 Expected email: {dist_respondent.respondent.email}")
        print(f"🔑 Client ID: {settings.GOOGLE_CLIENT_ID}")
        
        # Verify the token dengan Google
        idinfo = id_token.verify_oauth2_token(
            google_token, 
            google_requests.Request(), 
            settings.GOOGLE_CLIENT_ID
        )
        
        print(f"✅ Token verified successfully")
        print(f"📋 ID Info: {idinfo}")
        
        # Ambil email dari Google token
        google_email = idinfo.get('email')
        email_verified = idinfo.get('email_verified', False)
        
        print(f"📧 Google email: {google_email}")
        print(f"✓ Email verified: {email_verified}")
        
        if not email_verified:
            return Response({
                "detail": "Email Google belum terverifikasi",
                "error_code": "GOOGLE_EMAIL_NOT_VERIFIED"
            }, status=status.HTTP_403_FORBIDDEN)
        
        # Cek apakah email match dengan respondent
        if google_email.strip().lower() != dist_respondent.respondent.email.strip().lower():
            return Response({
                "detail": f"Email Google ({google_email}) tidak sesuai dengan penerima survey ({dist_respondent.respondent.email})",
                "error_code": "EMAIL_MISMATCH",
                "verified": False,
                "google_email": google_email,
                "expected_email": dist_respondent.respondent.email
            }, status=status.HTTP_403_FORBIDDEN)
        
    except ValueError as e:
        # Token tidak valid
        print(f"❌ Google token verification failed: {str(e)}")
        return Response({
            "detail": "Google token tidak valid atau sudah expired",
            "error_code": "INVALID_GOOGLE_TOKEN",
            "error": str(e)
        }, status=status.HTTP_401_UNAUTHORIZED)
    except Exception as e:
        print(f"❌ Unexpected error during verification: {str(e)}")
        return Response({
            "detail": "Terjadi kesalahan saat verifikasi",
            "error_code": "VERIFICATION_ERROR",
            "error": str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    # Email valid - cek survey status
    survey = dist_respondent.distribution.survey
    
    if not survey.is_active():
        return Response({
            "detail": "Survey sudah ditutup",
            "error_code": "SURVEY_CLOSED"
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Update status jadi delivered
    if dist_respondent.status in ["pending", "sent"]:
        dist_respondent.status = "delivered"
        dist_respondent.save()
    
    serializer = SurveyRespondentSerializer(survey)
    return Response({
        "verified": True,
        "survey": serializer.data,
        "respondent_email": dist_respondent.respondent.email,
        "verified_with": "google"
    })

@api_view(['POST'])
@permission_classes([])  # Public endpoint  
def verify_survey_email(request, token):
    """
    Verify email manual (fallback jika tidak menggunakan Google Sign-In)
    """
    email = request.data.get('email')
    
    if not email:
        return Response({
            "detail": "Email harus diisi",
            "error_code": "EMAIL_REQUIRED"
        }, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        dist_respondent = DistributionRespondent.objects.select_related(
            'distribution', 'distribution__survey', 'respondent'
        ).get(token=token)
    except DistributionRespondent.DoesNotExist:
        return Response({
            "detail": "Link survey tidak valid",
            "error_code": "INVALID_TOKEN"
        }, status=status.HTTP_404_NOT_FOUND)
    
    # Cek apakah email match
    if email.strip().lower() != dist_respondent.respondent.email.strip().lower():
        return Response({
            "detail": "Email tidak sesuai dengan penerima survey",
            "error_code": "EMAIL_MISMATCH",
            "verified": False
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Email valid - return survey data
    survey = dist_respondent.distribution.survey
    
    if not survey.is_active():
        return Response({
            "detail": "Survey sudah ditutup",
            "error_code": "SURVEY_CLOSED"
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Update status jadi delivered
    if dist_respondent.status in ["pending", "sent"]:
        dist_respondent.status = "delivered"
        dist_respondent.save()
    
    serializer = SurveyRespondentSerializer(survey)
    return Response({
        "verified": True,
        "survey": serializer.data,
        "respondent_email": dist_respondent.respondent.email,
        "verified_with": "manual"
    })


@api_view(['GET'])
@permission_classes([])  # Public endpoint
def check_survey_access(request, token):
    """Check apakah token valid dan survey masih aktif"""
    try:
        dist_respondent = DistributionRespondent.objects.select_related(
            'distribution', 'distribution__survey', 'respondent'
        ).get(token=token)
    except DistributionRespondent.DoesNotExist:
        return Response({
            "valid": False,
            "detail": "Link survey tidak valid",
            "error_code": "INVALID_TOKEN"
        }, status=status.HTTP_404_NOT_FOUND)
    
    survey = dist_respondent.distribution.survey
    
    if not survey.is_active():
        return Response({
            "valid": False,
            "detail": "Survey sudah ditutup",
            "error_code": "SURVEY_CLOSED",
            "survey_status": survey.get_status()
        }, status=status.HTTP_403_FORBIDDEN)
    
    # Cek apakah sudah pernah submit
    if dist_respondent.has_submitted():
        return Response({
            "valid": False,
            "detail": "Anda sudah pernah mengisi survey ini",
            "error_code": "ALREADY_SUBMITTED",
            "submitted_at": dist_respondent.submitted_at
        }, status=status.HTTP_400_BAD_REQUEST)
    
    return Response({
        "valid": True,
        "survey_title": survey.title,
        "expected_email": dist_respondent.respondent.email,
        "message": "Silakan login dengan Google untuk melanjutkan"
    })


class SurveyAccessView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, request, token=None):
        if token:
            # ✅ Private survey dengan token
            try:
                dist_respondent = DistributionRespondent.objects.select_related(
                    'distribution', 'distribution__survey', 'respondent'
                ).get(token=token)
            except DistributionRespondent.DoesNotExist:
                raise NotFound("Token tidak valid")
            
            survey = dist_respondent.distribution.survey
            
            # ✅ Cek apakah survey aktif
            if not survey.is_active():
                raise PermissionDenied("Survey sudah ditutup")
            
            # ✅ Return survey data
            serializer = SurveyRespondentSerializer(survey)
            return Response(serializer.data)
        else:
            # Public survey tanpa token
            survey_id = request.query_params.get("survey_id")
            if not survey_id:
                raise NotFound("Survey ID tidak diberikan")
            try:
                survey = Survey.objects.get(id=survey_id, distribution_type="public")
            except Survey.DoesNotExist:
                raise NotFound("Survey tidak ditemukan")
            
            if not survey.is_active():
                raise PermissionDenied("Survey sudah ditutup")
            
            serializer = SurveyRespondentSerializer(survey)
            return Response(serializer.data)


class SurveyDistributionViewSet(viewsets.ModelViewSet):
    queryset = SurveyDistribution.objects.all()
    serializer_class = SurveyDistributionSerializer
    authentication_classes = [APIKeyAuthentication, JWTAuthentication, SessionAuthentication]
    permission_classes = [HasAPIKeyOrIsAuthenticated, HasActiveSubscriptionForWrite]
    throttle_classes = [APIKeyRateThrottle]

    def get_queryset(self):
        """Owner, Manager, dan Integrator bisa lihat distributions"""
        user = self.request.user
        auth = self.request.auth

        if isinstance(auth, APIKey):
            team = get_team_from_api_key(self.request)
            if not team:
                return SurveyDistribution.objects.none()
            return SurveyDistribution.objects.filter(survey__team = team)
        
        return SurveyDistribution.objects.filter(
            Q(survey__team__owner=user) | Q(survey__team__teammember__user=user)
        ).distinct()

    def perform_create(self, serializer):
        """Create distribution - Hanya Manager"""
        survey = serializer.validated_data["survey"]

        if not survey.is_active():
            raise PermissionDenied(
                f"Survey '{survey.title}' tidak aktif (status: {survey.get_status()}). "
                "Hanya survey dengan status 'active' yang dapat didistribusikan."
            )
        
        if survey.distribution_type == "public":
            raise PermissionDenied ("Survey public tidak memerlukan distribusi manual")

        if isinstance(self.request.auth, APIKey):
            api_team = get_team_from_api_key(self.request)
            if not api_team or api_team != survey.team:
                raise PermissionDenied("API Key tidak berwenang atas distribusi survey")
            distribution = serializer.save()
        else: 
            # Owner tidak boleh create
            if survey.team.owner == self.request.user:
                raise PermissionDenied("Owner tidak bisa menambahkan distribusi survey")
        
            # Hanya manager yang boleh
            role = user_role_in_team(self.request.user, survey.team)
            if role != "manager":
                raise PermissionDenied("Hanya manager yang bisa membuat distribusi survey")
            
            distribution = serializer.save()
        
        respondent_id = self.request.data.get("respondent")
        if respondent_id:
            try:
                respondent = survey.team.respondent_set.get(id=respondent_id)
            except Exception:
                raise PermissionDenied("Respondent tidak ditemukan di tim ini")
            DistributionRespondent.objects.create(
                distribution = distribution,
                respondent = respondent,
                status="pending",
            )
        
        # Kirim email jika tidak ada schedule
        if not distribution.schedule_date:
            distribution.status = "sent"
            distribution.save()
            
            for dr in distribution.distributionrespondent_set.all():
                dr.status = "sent"
                dr.sent_at = timezone.now()
                dr.save()
                send_survey_invitation(dr)

    def perform_update(self, serializer):
        """Update distribution - Hanya Manager"""
        distribution = self.get_object()
        team = distribution.survey.team

        new_survey = serializer.validated_data.get("survey")
        if new_survey and new_survey != distribution.survey:
            if not new_survey.is_active():
                raise PermissionDenied(
                    f"Survey '{new_survey.title}' tidak aktif (status: {new_survey.get_status()}). "
                    "Hanya survey dengan status 'active' yang dapat didistribusikan."
                )

        if isinstance(self.request.auth, APIKey):
            api_team = get_team_from_api_key(self.request)
            if not api_team or api_team != team:
                raise PermissionDenied("API Key tidak berwenang untuk membuat distribusi survey ini")
            serializer.save()
            return

        # Owner tidak boleh update
        if team.owner == self.request.user:
            raise PermissionDenied("Owner tidak bisa melakukan perubahan")
        
        # Hanya manager yang boleh
        role = user_role_in_team(self.request.user, team)
        if role != "manager":
            raise PermissionDenied("Hanya manager yang bisa melakukan perubahan")
        
        serializer.save()

    def perform_destroy(self, instance):
        """Delete distribution - Hanya Manager"""
        team = instance.survey.team

        if isinstance(self.request.auth, APIKey):
            api_team = get_team_from_api_key(self.request)
            if not api_team or api_team != team:
                raise PermissionDenied ("API Key tidak berwenang untuk mengubah distribusi survey")
            instance.delete()
            return

        # Owner tidak boleh delete
        if team.owner == self.request.user:
            raise PermissionDenied("Owner tidak bisa menghapus distribusi survey")
        
        # Hanya manager yang boleh
        role = user_role_in_team(self.request.user, team)
        if role != "manager":
            raise PermissionDenied("Hanya manager yang bisa menghapus distribusi survey")
        
        instance.delete()

    @action(detail=False, methods=["post"])
    def bulk_create(self, request):
        """
        Bulk create distribution - Hanya Manager
        1 distribution untuk banyak respondents (private survey)
        ATAU 1 distribution tanpa respondent (public survey)
        """
        survey_id = request.data.get("survey")
        respondent_ids = request.data.get("respondents", [])
        schedule_date = request.data.get("schedule_date")

        if not survey_id:
            return Response({"detail": "Survey harus di isi"}, status=400)
        
        try:
            survey = Survey.objects.get(id=survey_id)
        except Survey.DoesNotExist:
            raise NotFound("Survey tidak ditemukan")
        
        if not survey.is_active():
            return Response({
                "detail": "Survey belum aktif atau sudah ditutup. Hanya survey aktif yang bisa didistribusikan.",
                "error_code": "SURVEY_NOT_ACTIVE",
                "survey_status": survey.get_status()
            }, status=status.HTTP_400_BAD_REQUEST)
        
        if survey.distribution_type == "public":
            raise PermissionDenied("Survey public tidak memerlukan distribusi manual")

        #jika menggunakan api key
        if isinstance(request.auth, APIKey):
            api_team = get_team_from_api_key(request)
            if not api_team or api_team != survey.team:
                raise PermissionDenied("API Key tidak berwenang unruk membuat distribusi survey")
            # Validasi: private survey harus ada respondents
            if survey.distribution_type == "private" and not respondent_ids:
                return Response(
                    {"detail": "Respondents harus di isi untuk survey private"}, 
                    status=400
                )
            
            # === UNTUK PUBLIC SURVEY ===
            if survey.distribution_type == "public":
                distribution = SurveyDistribution.objects.create(
                    survey=survey,
                    schedule_date=schedule_date,
                    status="pending" if schedule_date else "sent"
                )
                
                # Public survey tidak ada respondent, jadi tidak perlu kirim email
                return Response({
                    "detail": "Distribusi public dibuat",
                    "distribution_id": distribution.id,
                    "status": distribution.status
                }, status=201)
            
            # === UNTUK PRIVATE SURVEY ===
            # Buat 1 distribution untuk banyak respondents
            distribution = SurveyDistribution.objects.create(
                survey=survey,
                schedule_date=schedule_date,
                status="pending" if schedule_date else "sent"
            )
            
            # Tambahkan semua respondents ke distribution ini
            distribution.respondents.set(respondent_ids)
            
            # Kirim email jika tidak ada schedule
            if not schedule_date:
                for dr in distribution.distributionrespondent_set.all():
                    dr.status = "sent"
                    dr.sent_at = timezone.now()
                    dr.save()
                    send_survey_invitation(dr)
            
            return Response({
                "detail": f"1 distribution dibuat dengan {len(respondent_ids)} respondents",
                "distribution_id": distribution.id,
                "respondent_count": len(respondent_ids)
            }, status=201)
        
        # Cek otorisasi - Owner tidak boleh, hanya Manager
        if survey.team.owner == request.user:
            raise PermissionDenied("Owner tidak bisa menambahkan distribusi survey")
        
        role = user_role_in_team(request.user, survey.team)
        if role != "manager":
            raise PermissionDenied("Hanya manager yang bisa membuat distribusi survey")
        
        # Validasi: private survey harus ada respondents
        if survey.distribution_type == "private" and not respondent_ids:
            return Response(
                {"detail": "Respondents harus di isi untuk survey private"}, 
                status=400
            )
        
        # === UNTUK PUBLIC SURVEY ===
        if survey.distribution_type == "public":
            distribution = SurveyDistribution.objects.create(
                survey=survey,
                schedule_date=schedule_date,
                status="pending" if schedule_date else "sent"
            )
            
            # Public survey tidak ada respondent, jadi tidak perlu kirim email
            return Response({
                "detail": "Distribusi public dibuat",
                "distribution_id": distribution.id,
                "status": distribution.status
            }, status=201)
        
        # === UNTUK PRIVATE SURVEY ===
        # Buat 1 distribution untuk banyak respondents
        distribution = SurveyDistribution.objects.create(
            survey=survey,
            schedule_date=schedule_date,
            status="pending" if schedule_date else "sent"
        )
        
        # Tambahkan semua respondents ke distribution ini
        distribution.respondents.set(respondent_ids)
        
        # Kirim email jika tidak ada schedule
        if not schedule_date:
            for dr in distribution.distributionrespondent_set.all():
                dr.status = "sent"
                dr.sent_at = timezone.now()
                dr.save()
                send_survey_invitation(dr)
        
        return Response({
            "detail": f"1 distribution dibuat dengan {len(respondent_ids)} respondents",
            "distribution_id": distribution.id,
            "respondent_count": len(respondent_ids)
        }, status=201)


class SurveySubmitView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request, token=None):
        """Submit jawaban survey"""
        if token:
            # Private survey dengan token
            try:
                dist_respondent = DistributionRespondent.objects.select_related(
                    'distribution', 'distribution__survey', 'respondent'
                ).get(token=token)
            except DistributionRespondent.DoesNotExist:
                raise NotFound("Token tidak valid")
            
            #validasi email saat submit
            email_param = request.data.get('email')

            if not email_param:
                return Response({
                    "detail": "Email diperlukan untuk submit survey private.",
                    "error_code": "EMAIL_REQUIRED"
                }, status=status.HTTP_400_BAD_REQUEST)
            
            #validasi email harus sama dengan email respondent
            if email_param.lower() != dist_respondent.respondent.email.strip().lower():
                return Response({
                    "detail": "Survey harus di submit melalui email yang sama dengan email yang menerima survey.",
                    "error_code": "EMAIL_MISMATCH"
                }, status=status.HTTP_403_FORBIDDEN)
            
            #cek apakah respondent sudah pernah submit
            if dist_respondent.has_submitted():
                return Response({
                    "detail": "Anda sudah pernah mengisi survey ini",
                    "submitted_at": dist_respondent.submitted_at
                }, status=status.HTTP_400_BAD_REQUEST)
            
            distribution = dist_respondent.distribution
            survey = distribution.survey
            respondent = dist_respondent.respondent

        else:
            # Public survey tanpa token
            survey_id = request.data.get("survey_id")
            if not survey_id:
                return Response(
                    {"detail": "Survey ID diperlukan"}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            try:
                survey = Survey.objects.get(id=survey_id, distribution_type="public")
            except Survey.DoesNotExist:
                raise NotFound("Survey tidak ditemukan")
            respondent = None
            dist_respondent = None
        
        # Cek apakah survey masih aktif
        if not survey.is_active():
            raise PermissionDenied("Survey di tutup")
        
        # Cek kuota subscription
        rules = get_subscription_rules(survey.team)
        max_responses = rules.get("max_responses_per_survey")
        if max_responses is not None:
            current_count = SurveyResponse.objects.filter(survey=survey).count()
            if current_count >= max_responses:
                raise PermissionDenied("Kuota respon untuk survey ini sudah terpenuhi")
        
        # Validasi jawaban
        answers_data = request.data.get("answers", [])
        if not answers_data:
            return Response(
                {"detail": "Jawaban kosong"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Simpan response
        response = SurveyResponse.objects.create(
            survey=survey, 
            respondent=respondent
        )
        
        # Simpan semua answers
        for ans in answers_data:
            q_id = ans.get("question")
            try:
                question = Question.objects.get(id=q_id, survey=survey)
            except Question.DoesNotExist:
                continue

            answer = Answer.objects.create(
                response=response, 
                question=question, 
                answer_value=ans.get("answer_value")
            )
            
            # Simpan selected options (untuk multiple choice)
            selected_option_ids = ans.get("selected_options") or ans.get("selected_option_ids", [])
            
            if selected_option_ids and isinstance(selected_option_ids, list):
                for opt_id in selected_option_ids:
                    try:
                        # Validasi option milik question yang benar
                        option = Option.objects.get(id=opt_id, question=question)
                        AnswerOption.objects.create(answer=answer, option=option)
                    except Option.DoesNotExist:
                        # Skip jika option tidak valid
                        continue
        
        #update status jadi completed
        if token and dist_respondent:
            dist_respondent.status = "completed"
            dist_respondent.submitted_at = timezone.now()
            dist_respondent.save()
        
        # Trigger webhooks
        webhooks = Webhook.objects.filter(team=survey.team, event="response.new")
        for wb in webhooks:
            send_webhook(wb, {
                "event": "response.new",
                "survey_id": str(survey.id),
                "response_id": str(response.id),
                "submitted_at": str(response.submitted_at),
            })
        
        return Response(
            {"detail": "Jawaban berhasil di simpan"}, 
            status=status.HTTP_201_CREATED
        )