from django.http import HttpResponse
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
from io import BytesIO
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
import csv, json
from collections import Counter
from .models import SurveyResponse, Answer
from .serializers import SurveyResponseSerializer
from apps.surveys.models import Survey, Question, Option
from apps.subscriptions.utils import get_subscription_rules, check_subscription_access
from apps.users.models import TeamMember
from apps.api_keys.authentication import APIKeyAuthentication
from apps.api_keys.permissions import HasAPIKeyOrIsAuthenticated
from apps.api_keys.models import APIKey
from rest_framework.authentication import SessionAuthentication, BasicAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication
from django.db.models import Q, Count, Avg
from apps.subscriptions.permissions import HasActiveSubscription, HasActiveSubscriptionForWrite

class SurveyResponseViewSet(viewsets.ModelViewSet):
    queryset= SurveyResponse.objects.all()
    serializer_class = SurveyResponseSerializer
    permission_classes = [HasAPIKeyOrIsAuthenticated, HasActiveSubscriptionForWrite]
    authentication_classes = [APIKeyAuthentication, JWTAuthentication, SessionAuthentication]

    def get_queryset(self):
        if isinstance(self.request.auth, APIKey):
            team = self.request.api_key_team
            return SurveyResponse.objects.filter(survey__team=team)
    
        user = self.request.user
        if user.is_authenticated:
            return SurveyResponse.objects.filter(
                Q(survey__team__owner=user) |
            Q(survey__team__teammember__user=user)
        ).distinct()
        return SurveyResponse.objects.none()

    def perform_create(self, serializer):
        survey = serializer.validated_data["survey"]
        if not survey.is_active():
            raise PermissionDenied("Survey tidak bisa di akses")
        
        rules = get_subscription_rules(survey.team)
        max_responses = rules.get("max_responses_per_survey")
        if max_responses is not None:
            current_count = SurveyResponse.objects.filter(survey=survey).count()
            if current_count >= max_responses:
                raise PermissionDenied("Kuota respon untuk survey ini sudah penuh")
        serializer.save()
    
    def perform_destroy(self, instance):
        survey = instance.survey
        team = survey.team

        if isinstance(self.request.auth, APIKey):
            if team != self.request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang menghapus data respon survey")
            # API key milik tim yang sama -> boleh delete
            instance.delete()
            return

        user = self.request.user

        # Owner tidak boleh hapus
        if team.owner_id == user.id:
            raise PermissionDenied("Owner tidak bisa menghapus respon survey")

        # Hanya manager yang boleh hapus
        team_member = TeamMember.objects.filter(user=user, team=team).first()
        if not team_member or team_member.role != "manager":
            raise PermissionDenied("Hanya manager yang bisa menghapus respon survey")

        instance.delete()


    def _check_team_permission_and_plan(self, request, survey, export_type):
        if isinstance(request.auth, APIKey):
            team = request.api_key_team
            if survey.team != team:
                raise PermissionDenied("API Key tidak berwenang mengakses survey ini")
            
            rules = get_subscription_rules(team)
            allowed_formats = rules.get("data_export_formats", ["csv"])
            if export_type not in allowed_formats:
                raise PermissionDenied(
                    f"Paket API Key ini tidak mendukung format '{export_type}'. "
                    f"Format yang diizinkan: {', '.join(allowed_formats)}"
                )
            return rules
            
        user = request.user
        team = survey.team

        if team.owner == user:
            role = "owner"
        else:
            membership = TeamMember.objects.filter(user=user, team=team).first()
            role = membership.role if membership else None

        if role not in ["owner", "manager"]:
            raise PermissionDenied("Hanya owner atau manager yang bisa export data")
        
        rules = get_subscription_rules(team)
        allowed_formats = rules.get("data_export_formats", ["csv"])

        if export_type not in allowed_formats:
            raise PermissionDenied(
                f"Paket kamu tidak mendukung export format '{export_type}'. "
                f"Format yang diizinkan: {', '.join(allowed_formats)}"
            )
        return rules
    
    @action(detail=False, methods=["get"], url_path="analytics")
    def analytics(self, request):
        survey_id = request.query_params.get("survey_id")
        if not survey_id:
            return Response({"error": "Parameter survey id harus disertakan"}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            survey = Survey.objects.get(id=survey_id)
        except Survey.DoesNotExist:
            return Response({"error": "Survey tidak ditemukan"}, status=status.HTTP_404_NOT_FOUND)
        
        # Cek akses user
        user = request.user
        team = survey.team
        if isinstance(request.auth, APIKey):
            if team != request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang untuk mengakses survey ini")
        else:
            has_access = (
                team.owner == user or TeamMember.objects.filter(user=user, team=team).exists()
            )
            if not has_access:
                raise PermissionDenied("Anda tidak memiliki akses ke survey ini")
        
        # Ambil semua pertanyaan dan response
        questions = Question.objects.filter(survey=survey).order_by('order')
        responses = SurveyResponse.objects.filter(survey=survey)
        total_responses = responses.count()

        analytics_data = {
            "survey": {
                "id": survey.id,
                "title": survey.title,
                "total_responses": total_responses
            },
            "questions": []
        }

        for question in questions:
            question_data = {
                "id": question.id,
                "question_text": question.question_text,
                "question_type": question.question_type,
                "order": question.order,
                "data": None
            }

            answers = Answer.objects.filter(
                response__survey=survey,
                question=question
            ).prefetch_related('selected_options__option')

            if question.question_type in ["short_text", "long_text"]:
                # Jika tipe text, maka ambil semua jawaban
                text_answers = []
                for answer in answers:
                    if answer.answer_value:
                        text_answers.append({
                            "respondent": answer.response.respondent.name if answer.response.respondent else "Anonymous",
                            "submitted_at": answer.response.submitted_at.strftime("%Y-%m-%d %H:%M"),
                            "answer": answer.answer_value
                        })
                question_data["data"] = text_answers
            
            elif question.question_type == "multiple_choice":
                # Tampilkan semua opsi, termasuk yang count-nya 0
                option_counts = Counter()
                
                # Inisialisasi semua opsi dengan count 0
                all_options = Option.objects.filter(question=question)
                for opt in all_options:
                    option_counts[opt.option_text] = 0
                
                # Hitung opsi yang dipilih
                response_count = 0  # Jumlah responden yang menjawab pertanyaan ini
                for answer in answers:
                    selected_options = answer.selected_options.all()
                    if selected_options.exists():
                        response_count += 1
                        for selected in selected_options:
                            option_counts[selected.option.option_text] += 1
                
                question_data["data"] = [
                    {
                        "option": option_text,
                        "count": count,
                        # Persentase dari jumlah yang menjawab, bukan total responden
                        "percentage": round((count / response_count * 100), 2) if response_count > 0 else 0
                    }
                    for option_text, count in option_counts.items()
                ]
            
            elif question.question_type == "checkbox":
                # Tampilkan semua opsi, termasuk yang count-nya 0
                option_counts = Counter()
                
                # Inisialisasi semua opsi dengan count 0
                all_options = Option.objects.filter(question=question)
                for opt in all_options:
                    option_counts[opt.option_text] = 0
                
                # Hitung setiap opsi yang dipilih
                response_count = 0  # Jumlah responden yang menjawab pertanyaan ini
                for answer in answers:
                    selected_options = answer.selected_options.all()
                    if selected_options.exists():
                        response_count += 1
                        for selected in selected_options:
                            option_counts[selected.option.option_text] += 1
                
                question_data["data"] = [
                    {
                        "option": option_text,
                        "count": count,
                        # Untuk checkbox, persentase dari total responden yang menjawab
                        "percentage": round((count / response_count * 100), 2) if response_count > 0 else 0
                    }
                    for option_text, count in option_counts.items()
                ]
            
            elif question.question_type == "rating":
                # Tampilkan semua rating 1-5, termasuk yang tidak dipilih
                rating_counts = Counter()
                
                # Inisialisasi rating 1-5 dengan count 0
                for r in range(1, 6):
                    rating_counts[r] = 0
                
                # Hitung rating
                total_rating = 0
                rating_responses = 0

                for answer in answers:
                    if answer.answer_value and answer.answer_value.isdigit():
                        rating = int(answer.answer_value)
                        if 1 <= rating <= 5:  # Validasi rating
                            rating_counts[rating] += 1
                            total_rating += rating
                            rating_responses += 1
                
                average_rating = round(total_rating / rating_responses, 2) if rating_responses > 0 else 0

                question_data["data"] = {
                    "distribution": [
                        {
                            "rating": rating,
                            "count": count,
                            "percentage": round((count / rating_responses * 100), 2) if rating_responses > 0 else 0
                        }
                        for rating, count in sorted(rating_counts.items())
                    ],
                    "average": average_rating,
                    "total_responses": rating_responses
                }
            
            analytics_data["questions"].append(question_data)
        
        return Response(analytics_data, status=status.HTTP_200_OK)
    
    @action(detail=False, methods=["get"], url_path="export")
    def export(self, request):
        survey_id = request.query_params.get("survey_id")
        export_type = request.query_params.get("type", "csv").lower()

        if not survey_id:
            return Response({"error": "Parameter survey_id harus di sertakan"}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            survey = Survey.objects.get(id=survey_id)
        except Survey.DoesNotExist:
            return Response({"error": "survey tidak ditemukan"}, status=status.HTTP_404_NOT_FOUND)
        
        team= survey.team

        #cek subscription aktif
        try:
            check_subscription_access(team)
        except PermissionDenied as e:
            return Response({
                "detail": "Paket anda sudah expired. Silahkan perpanjang atau upgrade paket untuk melanjutkan export."
            }, status=status.HTTP_403_FORBIDDEN)

        # cek hak akses format export berdasarkan paket
        try:
            self._check_team_permission_and_plan(request, survey, export_type)
        except PermissionDenied as e:
            error_msg = str(e)
            # kalau format export tidak didukung paket saat ini
            if "tidak mendukung" in error_msg or "tidak mendukung export format" in error_msg:
                return Response(
                    {"detail": "Paket Anda tidak mendukung format export ini."},
                    status=status.HTTP_403_FORBIDDEN
                )
            return Response({"detail": error_msg}, status=status.HTTP_403_FORBIDDEN)

        # Ambil data
        responses = SurveyResponse.objects.filter(survey=survey) \
            .select_related("respondent") \
            .prefetch_related("answers__selected_options__option")

        # EXPORT CSV
        if export_type == "csv":
            response = HttpResponse(content_type="text/csv")
            response["Content-Disposition"] = f'attachment; filename="survey_{survey_id}_responses.csv"'
            writer = csv.writer(response)
            writer.writerow(["Respondent", "Submitted At", "Question", "Answer"])

            for r in responses:
                for a in r.answers.all():
                    answer_text = a.answer_value or ", ".join(
                        [opt.option.option_text for opt in a.selected_options.all()]
                    )
                    writer.writerow([
                        r.respondent.name if r.respondent else "-",
                        r.submitted_at.strftime("%Y-%m-%d %H:%M"),
                        a.question.question_text,
                        answer_text
                    ])
            return response

        # EXPORT JSON
        elif export_type == "json":
            data = []
            for r in responses:
                answers = []
                for a in r.answers.all():
                    answers.append({
                        "question": a.question.question_text,
                        "answer": a.answer_value or ", ".join(
                            [opt.option.option_text for opt in a.selected_options.all()]
                        )
                    })
                data.append({
                    "respondent": r.respondent.name if r.respondent else "-",
                    "submitted_at": r.submitted_at.strftime("%Y-%m-%d %H:%M"),
                    "answers": answers
                })
            return Response(data, content_type="application/json")

        # EXPORT PDF
        elif export_type == "pdf":
            buffer = BytesIO()
            p = canvas.Canvas(buffer, pagesize=letter)
            width, height = letter
            y = height - 50

            p.setFont("Helvetica-Bold", 14)
            p.drawString(50, y, f"Survey: {survey.title}")
            y -= 30
            p.setFont("Helvetica", 10)

            for r in responses:
                if y < 100:
                    p.showPage()
                    y = height - 50

                p.drawString(50, y, f"Respondent: {r.respondent.name if r.respondent else '-'}")
                y -= 15
                p.drawString(50, y, f"Submitted: {r.submitted_at.strftime('%Y-%m-%d %H:%M')}")
                y -= 20

                for a in r.answers.all():
                    if y < 100:
                        p.showPage()
                        y = height - 50
                    answer_text = a.answer_value or ", ".join(
                        [opt.option.option_text for opt in a.selected_options.all()]
                    )
                    p.drawString(70, y, f"Q: {a.question.question_text}")
                    y -= 12
                    p.drawString(90, y, f"A: {answer_text}")
                    y -= 20
                y -= 10

            p.save()
            buffer.seek(0)
            response = HttpResponse(buffer, content_type="application/pdf")
            response["Content-Disposition"] = f'attachment; filename="survey_{survey_id}_responses.pdf"'
            return response

        # Format salah
        return Response(
            {"error": "Format export tidak valid. Gunakan csv, pdf, atau json."},
            status=status.HTTP_400_BAD_REQUEST
        )