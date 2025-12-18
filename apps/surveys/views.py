from django.shortcuts import render
from rest_framework import viewsets, generics, permissions, status
from rest_framework.permissions import IsAuthenticated, AllowAny
from .models import Survey, Question, Option, SurveyTheme
from .serializers import SurveySerializer, QuestionSerializer, OptionSerializer, SurveyThemeSerializer
from rest_framework.exceptions import PermissionDenied, ValidationError
from django.db.models import Q, Min, Max
from apps.users.models import TeamMember, Team
from apps.subscriptions.utils import get_subscription_rules
from django.utils import timezone
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from rest_framework import status
from apps.api_keys.permissions import HasAPIKeyOrIsAuthenticated
from apps.api_keys.models import APIKey
from apps.api_keys.authentication import APIKeyAuthentication
from apps.api_keys.throttling import APIKeyRateThrottle
from rest_framework.authentication import SessionAuthentication, BasicAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication
from apps.subscriptions.models import Subscription
from apps.subscriptions.permissions import HasActiveSubscription, HasActiveSubscriptionForWrite
import os

def user_role_in_team(user, team):
    #cek role user di dalam tim tertentu
    try:
        member = TeamMember.objects.get(user=user, team=team) #ngecek member yang login apakah dia bagian dari team member engga
        return member.role #kalo iya, return role nya dimana
    except TeamMember.DoesNotExist: #kalo engga maka return nya none
        return None

class SurveyViewSet(viewsets.ModelViewSet):
    queryset=Survey.objects.all()
    serializer_class = SurveySerializer
    authentication_classes = [APIKeyAuthentication, JWTAuthentication, SessionAuthentication]
    permission_classes = [HasAPIKeyOrIsAuthenticated, HasActiveSubscriptionForWrite]
    throttle_classes = [APIKeyRateThrottle]

    def get_queryset(self):
        #jika akses menggunakan API Key
        if isinstance(self.request.auth, APIKey):
            team = self.request.api_key_team
            return Survey.objects.filter(team=team)
        
        #jika akses via user login
        user = self.request.user
        if user and user.is_authenticated:
            return Survey.objects.filter(
                Q(team__owner=user)|Q(team__teammember__user=user)
            ).distinct()
        
        return Survey.objects.none()
    
    def perform_create(self, serializer):
        team = serializer.validated_data["team"]

        #jika membuat survey dengan API Key
        if isinstance(self.request.auth, APIKey):
            if team != self.request.api_key_team:
                raise PermissionDenied ("API Key tidak berwenang untuk tim ini")
            #api key otomatis di anggap mewakili tim, jadi role user di skip
        else:
            if user_role_in_team(self.request.user, team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa membuat survey")
        
        rules = get_subscription_rules(team)
        if rules["max_surveys_per_month"] is not None:
            now = timezone.now()
            month_surveys = Survey.objects.filter(
                team=team, created_at__year=now.year, created_at__month=now.month
            ).count()
            if month_surveys >= rules["max_surveys_per_month"]:
                raise PermissionDenied("Kuota survey bulan ini sudah habis sesuai paket")
            
        serializer.save()

    def perform_update(self, serializer):
        survey = self.get_object()

        if isinstance(self.request.auth, APIKey):
            if survey.team != self.request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang mengubah survey ini")
        else:
            if user_role_in_team(self.request.user, survey.team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa melakukan perubahan")
        serializer.save()

    def perform_destroy(self, instance):
        if isinstance(self.request.auth, APIKey):
            if instance.team != self.request.api_key_team:
                raise PermissionDenied ("API Key tidak berwenang menghapus survey ini")
        else:
            if user_role_in_team(self.request.user, instance.team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa menghapus survey")
        instance.delete()
    
    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        survey = self.get_object()

        if isinstance(request.auth, APIKey):
            if survey.team != request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang menduplikat survey")
        else:
            if user_role_in_team(request.user, survey.team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa menduplikat survey")
        
        new_survey = Survey.objects.create(
            team = survey.team,
            title = f"{survey.title} (Copy)",
            description = survey.description,
            status="draft",
            distribution_type = survey.distribution_type,
            start_date = None,
            end_date = None,
        )
        for q in survey.questions.all():
            new_q = Question.objects.create(
                survey = new_survey,
                question_text = q.question_text,
                question_type = q.question_type,
                order = q.order,
            )
            for opt in q.options.all():
                Option.objects.create(
                    question = new_q,
                    option_text = opt.option_text
                )
        
        serializer = self.get_serializer(new_survey)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

class QuestionViewSet(viewsets.ModelViewSet):
    queryset = Question.objects.all()
    serializer_class = QuestionSerializer
    authentication_classes = [APIKeyAuthentication, JWTAuthentication, SessionAuthentication]
    permission_classes = [HasAPIKeyOrIsAuthenticated, HasActiveSubscriptionForWrite]
    throttle_classes = [APIKeyRateThrottle]

    def get_queryset(self):
        if isinstance(self.request.auth, APIKey):
            team = self.request.api_key_team
            return Question.objects.filter(survey__team = team)
        
        user = self.request.user
        return Question.objects.filter( #mengambil semua data question dengan di filter terlebih dahulu, jika iya maka di tampilkan
            Q(survey__team__owner=user) | Q(survey__team__teammember__user=user) #jika user yang login merupakan owner team atau bagian dari team member
        ).distinct()
    
    def perform_create(self, serializer):
        survey = serializer.validated_data["survey"]
        order = serializer.validated_data.get("order", 1)

        if isinstance(self.request.auth, APIKey):
            if survey.team != self.request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang mengubah survey ini")
        else:
            if user_role_in_team(self.request.user, survey.team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa membuat pertanyaan")
        
        #reorder
        existing_question = Question.objects.filter(survey=survey, order=order).first()
        if existing_question:
            Question.reorder_questions(survey,order)

        serializer.save()

    def perform_update(self, serializer):
        question= self.get_object()
        new_order = serializer.validated_data.get("order")
        old_order = question.order

        if isinstance(self.request.auth, APIKey):
            if question.survey.team != self.request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang mengubah survey ini")
        else:
            if user_role_in_team(self.request.user, question.survey.team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa melakukan perubahan pertanyaan")
        
        #validasi order
        if new_order and new_order != old_order:
            #validasi 1 : parent question (digunakan sebagai kondisi)
            if question.has_dependent_questions():
                #ambil order terkecil 
                min_dependent_order = question.dependent_questions.aggregate(
                    min_order=Min('order')
                )['min_order']

                #order baru harus lebih kecil
                if new_order >= min_dependent_order:
                    dependent_questions = question.dependent_questions.order_by('order')
                    dependent_names = ', '.join([
                        f'"{q.question_text[:30]}..." (order {q.order})' 
                        for q in dependent_questions
                    ])
                    
                    raise ValidationError({
                        "order": f"Tidak dapat memindahkan ke order {new_order}. "
                                f"Pertanyaan ini digunakan sebagai kondisi oleh: {dependent_names}. "
                                f"Maksimal order yang diperbolehkan: {min_dependent_order - 1}."
                    })
            
            #validasi 2: child question (bergantung pada pertanyaan lain)
            if question.has_condition and question.condition_question:
                condition_order = question.condition_question.order

                if new_order <= condition_order:
                    raise ValidationError({
                        "order": f"Pertanyaan ini bergantung pada \"{question.condition_question.question_text[:40]}...\" (order {condition_order}). "
                                f"Anda hanya bisa memindahkan ke order {condition_order + 1} atau lebih besar."
                    })
            
            #reordering setelah validasi pass
            Question.reorder_questions(
                question.survey, 
                new_order, 
                old_order=old_order,  # ✨ Pass old_order
                exclude_question_id=question.id
            )

        serializer.save()

    def perform_destroy(self, instance):
        if isinstance(self.request.auth, APIKey):
            if instance.survey.team != self.request.api_key_team:
                raise PermissionDenied ("API Key tidak berwenang menghapus survey ini")
        else:
            if user_role_in_team(self.request.user, instance.survey.team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa menghapus pertanyaan")
        survey = instance.survey
        order_deleted = instance.order
        instance.delete()

        questions_to_update = Question.objects.filter(
            survey=survey,
            order__gt=order_deleted
        ).order_by('order')

        for q in questions_to_update:
            q.order -= 1
            q.save(update_fields=['order'])


@api_view(["POST"])
@permission_classes([HasAPIKeyOrIsAuthenticated, HasActiveSubscriptionForWrite])
def check_order_conflict(request, survey_id):
    """
    Check if order already exists in survey
    Returns conflict info if order is taken
    """
    order = request.data.get("order")
    question_id = request.data.get("question_id")  # For update operations
    
    if not order:
        return Response(
            {"detail": "Parameter order diperlukan"},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        survey = Survey.objects.get(id=survey_id)
    except Survey.DoesNotExist:
        return Response(
            {"detail": "Survey tidak ditemukan"},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # Check permission
    if isinstance(request.auth, APIKey):
        if survey.team != request.api_key_team:
            raise PermissionDenied("API Key tidak berwenang mengakses survey ini")
    else:
        user = request.user
        if user_role_in_team(user, survey.team) != "manager":
            raise PermissionDenied("Hanya manager yang bisa mengakses fitur ini")
    
    # Check if order exists
    existing_query = Question.objects.filter(survey=survey, order=order)
    
    if question_id:
        existing_query = existing_query.exclude(id=question_id)
    
    existing_question = existing_query.first()
    
    if existing_question:
        # Count how many questions will be affected
        affected_count = Question.objects.filter(
            survey=survey,
            order__gte=order
        ).count()
        
        if question_id:
            affected_count = Question.objects.filter(
                survey=survey,
                order__gte=order
            ).exclude(id=question_id).count()
        
        return Response({
            "conflict": True,
            "existing_question": {
                "id": existing_question.id,
                "question_text": existing_question.question_text,
                "order": existing_question.order
            },
            "affected_count": affected_count,
            "message": f"Urutan {order} sudah digunakan oleh pertanyaan lain. {affected_count} pertanyaan akan bergeser ke bawah."
        })
    
    return Response({
        "conflict": False,
        "message": "Urutan tersedia"
    })

@api_view(["POST"])
@permission_classes([HasAPIKeyOrIsAuthenticated, HasActiveSubscriptionForWrite])
def set_question_condition(request, question_id):
    try:
        question = Question.objects.get(id=question_id)
    except Question.DoesNotExist:
        return Response(
            {"detail": "Pertanyaan tidak ditemukan"},
            status=status.HTTP_404_NOT_FOUND
        )
    
    survey = question.survey
    user = request.user

    #menggunakan API Key
    if isinstance(request.auth, APIKey):
        if survey.team != request.api_key_team:
            raise PermissionDenied("API Key tidak berwenang mengatur pertanyaan ini")
    else:
        try:
            member = TeamMember.objects.get(user=user, team=survey.team)
            if member.role != "manager":
                raise PermissionDenied("Hanya manager tim yang bisa mengatur conditional logic")
        except TeamMember.DoesNotExist:
            raise PermissionDenied("Hanya manager tim yang bisa mengatur conditional logic")
    
    #cek subscription dan fitur
    try:
        subscription = Subscription.objects.get(team=survey.team)

        #cek paket expired
        if subscription.package != "starter":
            if not subscription.is_active():
                expired_date = subscription.expires_at.strftime('%d %B %Y') if subscription.expires_at else 'N/A'
                return Response(
                    {
                        "detail": f"Paket {subscription.get_package_display()} untuk tim telah berakhir pada {expired_date}. Silakan perpanjang subscription.",
                        "error_type": "subscription_expired",
                        "expired": True,
                        "end_date": subscription.expires_at.isoformat() if subscription.expires_at else None,
                        "plan_name": subscription.get_package_display()
                    }, status=status.HTTP_403_FORBIDDEN
                )
            
        # Cek apakah paket mendukung conditional logic
        rules = get_subscription_rules(survey.team)
        if not rules.get("conditional_logic", False):
            return Response(
                {
                    "detail": "Fitur Conditional Logic tidak tersedia pada paket Anda.",
                    "current_package": getattr(survey.team.subscription, 'package', 'starter'),
                    "required_packages": ["pro", "enterprise"]
                },
                status=status.HTTP_403_FORBIDDEN
            )
    except Subscription.DoesNotExist:
        # Tidak ada subscription = paket free/starter
        return Response(
            {
                "detail": "Fitur Conditional Logic tidak tersedia pada paket Free. Upgrade ke paket Pro atau Enterprise.",
                "error_type": "feature_not_available",
                "feature_not_available": True,
                "current_package": "Free",
                "required_packages": ["Pro", "Enterprise"]
            },
            status=status.HTTP_403_FORBIDDEN
        )
    
    # Update conditional logic
    has_condition = request.data.get("has_condition", False)
    
    if not has_condition:
        # Reset conditional logic
        question.has_condition = False
        question.condition_question = None
        question.condition_operator = None
        question.condition_value = None
        question.save()
        
        return Response({
            "message": "Conditional logic berhasil dihapus",
            "question_id": question.id
        })
    
    # Set conditional logic
    condition_question_id = request.data.get("condition_question_id")
    condition_operator = request.data.get("condition_operator")
    condition_value = request.data.get("condition_value")
    
    # Validasi
    if not condition_question_id:
        raise ValidationError({"condition_question_id": "Pertanyaan kondisi harus dipilih"})
    
    if not condition_operator:
        raise ValidationError({"condition_operator": "Operator kondisi harus dipilih"})
    
    if condition_value is None:
        raise ValidationError({"condition_value": "Nilai kondisi harus diisi"})
    
    try:
        condition_question = Question.objects.get(id=condition_question_id, survey=survey)
    except Question.DoesNotExist:
        raise ValidationError({"condition_question_id": "Pertanyaan kondisi tidak ditemukan dalam survey ini"})
    
    # Validasi order
    if condition_question.order >= question.order:
        raise ValidationError({
            "condition_question_id": "Pertanyaan kondisi harus berada sebelum pertanyaan ini"
        })
    
    # Validasi circular dependency
    if condition_question.id == question.id:
        raise ValidationError({
            "condition_question_id": "Pertanyaan tidak boleh bergantung pada dirinya sendiri"
        })
    
    # Update question
    question.has_condition = True
    question.condition_question = condition_question
    question.condition_operator = condition_operator
    question.condition_value = condition_value
    question.save()
    
    return Response({
        "message": "Conditional logic berhasil diatur",
        "question_id": question.id,
        "condition": {
            "question_text": condition_question.question_text,
            "operator": condition_operator,
            "value": condition_value
        }
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_conditional_questions(request, survey_id):
    """
    Mendapatkan daftar pertanyaan yang bisa dijadikan kondisi
    untuk pertanyaan tertentu (hanya pertanyaan sebelumnya)
    """
    question_id = request.query_params.get("question_id")
    
    if not question_id:
        return Response(
            {"detail": "Parameter question_id diperlukan"},
            status=status.HTTP_400_BAD_REQUEST
        )
    
    try:
        question = Question.objects.get(id=question_id, survey_id=survey_id)
    except Question.DoesNotExist:
        return Response(
            {"detail": "Pertanyaan tidak ditemukan"},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # Ambil pertanyaan sebelumnya
    available_questions = Question.objects.filter(
        survey_id=survey_id,
        order__lt=question.order
    ).order_by("order")
    
    data = [{
        "id": q.id,
        "question_text": q.question_text,
        "question_type": q.question_type,
        "order": q.order,
        "options": [{"id": opt.id, "text": opt.option_text} for opt in q.options.all()]
    } for q in available_questions]
    
    return Response(data)

class OptionViewSet(viewsets.ModelViewSet):
    queryset = Option.objects.all()
    serializer_class = OptionSerializer
    authentication_classes = [APIKeyAuthentication, JWTAuthentication, SessionAuthentication]
    permission_classes = [HasAPIKeyOrIsAuthenticated, HasActiveSubscriptionForWrite]
    throttle_classes = [APIKeyRateThrottle]

    def get_queryset(self):
        if isinstance(self.request.auth, APIKey):
            team = self.request.api_key_team
            return Option.objects.filter(question__survey__team = team)
        
        user = self.request.user
        return Option.objects.filter(
            Q(question__survey__team__owner=user) | Q(question__survey__team__teammember__user=user)
        ).distinct()
    
    def perform_create(self, serializer):
        question = serializer.validated_data["question"]

        if isinstance(self.request.auth, APIKey):
            if question.survey.team != self.request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang mengubah survey ini")
        else:
            if user_role_in_team(self.request.user, question.survey.team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa membuat option")
        serializer.save()

    def perform_update(self, serializer):
        option = self.get_object()

        if isinstance(self.request.auth, APIKey):
            if option.question.survey.team != self.request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang mengubah survey ini")
        else:
            if user_role_in_team(self.request.user, option.question.survey.team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa melakukan perubahan")
        serializer.save()

    def perform_destroy(self, instance):
        if isinstance(self.request.auth, APIKey):
            if instance.question.survey.team != self.request.api_key_team:
                raise PermissionDenied ("API Key tidak berwenang menghapus survey ini")
        else:
            if user_role_in_team(self.request.user, instance.question.survey.team) != "manager":
                raise PermissionDenied("Hanya manager yang bisa menghapus option")
        instance.delete()


class SurveyThemeDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = SurveyThemeSerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [permissions.IsAuthenticated()]

    def get_object(self):
        survey_id = self.kwargs["survey_id"]
        theme, created = SurveyTheme.objects.get_or_create(survey_id=survey_id)
        print("===========",theme, survey_id)
        return theme
    
    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def update(self, request, *args, **kwargs):
        theme = self.get_object()
        survey = theme.survey
        user = request.user

        # 🔒 Validasi manager
        try:
            member = TeamMember.objects.get(user=user, team=survey.team)
            if member.role != "manager":
                return Response(
                    {"detail": "Hanya manager yang bisa mengubah tema survei."}, 
                    status=status.HTTP_403_FORBIDDEN
                )
        except TeamMember.DoesNotExist:
            return Response(
                {"detail": "Hanya manager yang bisa mengubah tema survei."}, 
                status=status.HTTP_403_FORBIDDEN
            )

        # ⚙️ Cek paket subscription
        try:
            subscription = Subscription.objects.get(team=survey.team)
            
            if subscription.package != "starter":
                if not subscription.is_active():
                    expired_date = subscription.expires_at.strftime('%d %B %Y') if subscription.expires_at else 'N/A'
                    return Response(
                        {
                            "detail": f"Paket {subscription.get_package_display()} Anda telah berakhir pada {expired_date}. Silahkan perpanjang atau ubah paket.",
                            "expired": True,
                            "end_date": subscription.expires_at.isoformat() if subscription.expires_at else None,
                            "plan_name": subscription.get_package_display()
                        },
                        status=status.HTTP_403_FORBIDDEN
                    )
            
            rules = get_subscription_rules(survey.team)
            if not rules.get("custom_branding", False):
                return Response(
                    {
                        "detail": "Fitur Custom Branding tidak tersedia pada paket Anda. Upgrade ke paket Pro atau Enterprise untuk menggunakan fitur ini.",
                        "feature_not_available": True,
                        "current_package": subscription.get_package_display()
                    },
                    status=status.HTTP_403_FORBIDDEN
                )
        except Subscription.DoesNotExist:
            return Response(
                {
                    "detail": "Fitur Custom Branding tidak tersedia pada paket Anda. Upgrade ke paket Pro atau Enterprise untuk menggunakan fitur ini.",
                    "feature_not_available": True,
                    "current_package": "Free"
                },
                status=status.HTTP_403_FORBIDDEN
            )
        
        # 🗑️ HANDLE LOGO DELETION
        if 'remove_logo' in request.data and request.data['remove_logo'] == 'true':
            if theme.logo:
                if os.path.isfile(theme.logo.path):
                    os.remove(theme.logo.path)
                theme.logo = None
                theme.save()
            
            # ✨ PENTING: Update field warna tanpa logo
            theme.primary_color = request.data.get('primary_color', theme.primary_color)
            theme.background_color = request.data.get('background_color', theme.background_color)
            theme.text_color = request.data.get('text_color', theme.text_color)
            theme.font_family = request.data.get('font_family', theme.font_family)
            theme.save()
            
            serializer = self.get_serializer(theme)
            return Response(serializer.data)

        # 🔄 HANDLE LOGO UPDATE (Upload logo baru)
        if 'logo' in request.FILES:
            # Hapus logo lama jika ada
            if theme.logo:
                if os.path.isfile(theme.logo.path):
                    os.remove(theme.logo.path)
            
            # ✨ PENTING: Set logo baru secara manual
            theme.logo = request.FILES['logo']
        
        # ✨ Update field lainnya
        theme.primary_color = request.data.get('primary_color', theme.primary_color)
        theme.background_color = request.data.get('background_color', theme.background_color)
        theme.text_color = request.data.get('text_color', theme.text_color)
        theme.font_family = request.data.get('font_family', theme.font_family)
        theme.save()
        
        serializer = self.get_serializer(theme)
        return Response(serializer.data)
    
    def retrieve(self, request, *args, **kwargs):
        theme = self.get_object()
        serializer = self.get_serializer(theme)
        return Response (serializer.data)