from django.shortcuts import render
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from .models import Respondent
from .serializers import RespondentSerializer
from apps.users.models import TeamMember, Team
from django.utils import timezone
from apps.webhooks.models import Webhook
from apps.webhooks.utils import send_webhook
from apps.api_keys.authentication import APIKeyAuthentication
from apps.api_keys.permissions import HasAPIKeyOrIsAuthenticated
from apps.api_keys.models import APIKey
from apps.api_keys.throttling import APIKeyRateThrottle
from rest_framework.authentication import SessionAuthentication, BasicAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication
from apps.subscriptions.permissions import HasActiveSubscription, HasActiveSubscriptionForWrite
import openpyxl
from io import BytesIO
from django.db import transaction
from django.http import HttpResponse

class RespondentViewSet(viewsets.ModelViewSet):
    serializer_class=RespondentSerializer
    authentication_classes = [APIKeyAuthentication, JWTAuthentication, SessionAuthentication]
    permission_classes=[HasAPIKeyOrIsAuthenticated, HasActiveSubscriptionForWrite]
    throttle_classes = [APIKeyRateThrottle]

    def get_queryset(self):
        if isinstance(self.request.auth, APIKey):
            team = self.request.api_key_team
            return Respondent.objects.filter(team=team)
        
        return Respondent.objects.filter(team_id__in=self._get_user_teams())
    
    def perform_create(self, serializer):
        team_id = self.request.data.get("team")
        if not team_id:
            raise PermissionDenied("anda harus tergabung dalam team")
        try:
            team=Team.objects.get(id=team_id)
        except Team.DoesNotExist:
            raise PermissionDenied("Team tidak ditemukan")
        
        #jika menggunakan API Key
        if isinstance(self.request.auth, APIKey):
            if team != self.request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang untuk membuat respondent tim")
            respondent = serializer.save(team=team)
        else:
            if team.owner == self.request.user:
                raise PermissionDenied("Owner tidak bisa menambahkan respondent")
        
            team_member = TeamMember.objects.filter(user=self.request.user, team = team).first()
            if not team_member or team_member.role != "manager":
                raise PermissionDenied("Hanya manager yang bisa menambahkan respondent")
            respondent = serializer.save(team=team)

        webhooks = Webhook.objects.filter(team=team, event="respondent.create")
        for wb in webhooks:
            send_webhook(wb, {
                "event": "respondent.create",
                "timestamp": timezone.now().isoformat(),
                "data": {
                    "respondent_id": str(respondent.id),
                    "name": respondent.name,
                    "email": respondent.email,
                    "phone": respondent.phone,
                    "team_id": str(team.id)
                },
            })
    
    def perform_update(self, serializer):
        respondent = serializer.instance
        team = respondent.team

        if isinstance(self.request.auth, APIKey):
            if team != self.request.api_key_team:
                raise PermissionDenied ("API Key tidak berwenang mengubah respondent")
        else:
            if team.owner_id == self.request.user.id:
                raise PermissionDenied("Owner tidak bisa melakukan perubahan")
        
            team_member = TeamMember.objects.filter(user=self.request.user, team=team). first()
            if not team_member or team_member.role !="manager":
                raise PermissionDenied("Hanya manager yang bisa melakukan perubahan")
            serializer.save()
    
    def perform_destroy(self, instance):
        team = instance.team

        if isinstance(self.request.auth, APIKey):
            if team != self.request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang untuk menghapus respondent")
        else:
            if team.owner_id == self.request.user.id:
                raise PermissionDenied("Owner tidak bisa menghapus respondent")
        
            team_member = TeamMember.objects.filter(user=self.request.user,team=team). first()
            if not team_member or team_member.role !="manager":
                raise PermissionDenied("Hanya manager yang bisa menghapus respondent")
            instance.delete()
    
    @action(detail=False, methods=['post'], url_path='import-excel')
    def import_excel(self, request):
        #validasi file
        if 'file' not in request.FILES:
            return Response({'error': 'File Excel tidak ditemukan'}, status=status.HTTP_400_BAD_REQUEST)
        #validasi team_id
        team_id = request.data.get('team')
        if not team_id:
            return Response({'error': 'Team ID harus disertakan'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            team = Team.objects.get(id=team_id)
        except Team.DoesNotExist:
            return Response({'error': 'Team tidak ditemukan'}, status=status.HTTP_404_NOT_FOUND)
        
        #cek permission
        if isinstance(request.auth, APIKey):
            if team != request.api_key_team:
                raise PermissionDenied("API Key tidak berwenang untuk import respondent tim ini")
        else:
            if team.owner == request.user:
                raise PermissionDenied("Owner tidak bisa menambahkan respondent")
            
            team_member = TeamMember.objects.filter(user=request.user, team=team). first()
            if not team_member or team_member.role != "manager":
                raise PermissionDenied("Hanya manager yang bisa melakukan import respondent")
        
        excel_file = request.FILES['file']

        #validasi ekstensi file
        if not excel_file.name.endswith(('.xlsx', '.xls')):
            return Response({'error': 'File harus berformat (.xlsx atau .xls)'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            #membaca file
            workbook = openpyxl.load_workbook(BytesIO(excel_file.read()))
            sheet = workbook.active
            success_count = 0
            error_count = 0
            errors = []

            #skip header/baris pertama
            rows = list(sheet.iter_rows(min_row=2, values_only=True))
            if not rows:
                return Response({'error': 'File Excel kosong atau hanya berisi header'}, status=status.HTTP_400_BAD_REQUEST)
            
            #proses setiap baris
            with transaction.atomic():
                for idx, row in enumerate(rows, start=2):
                    #skip baris yang kosong
                    if not any(row):
                        continue
                    try:
                        #ambil data dari kolom name, email, phone
                        name = str(row[0]).strip() if row[0] else None
                        email = str(row[1]).strip() if row[1] else None
                        phone = str(row[2]).strip() if row[2] else None

                        #validasi field wajib
                        if not name:
                            errors.append({
                                'row': idx,
                                'error': 'Nama tidak boleh kosong'
                            })
                            error_count += 1
                            continue
                        if not email:
                            errors.append({
                                'row': idx,
                                'error': 'Email tidak boleh kosong'
                            })
                            error_count += 1
                            continue

                        #cek duplikat email dalam tim yang sama
                        if Respondent.objects.filter(team=team, email=email).exists():
                            errors.append({
                                'row': idx,
                                'error': f'Email {email} sudah terdaftar di tim ini'
                            })
                            error_count += 1
                            continue

                        #buat respondent baru
                        respondent = Respondent.objects.create(
                            team = team,
                            name = name,
                            email = email,
                            phone = phone
                        )
                        success_count += 1

                        #trigger webhook
                        webhooks = Webhook.objects.filter(team=team, event="respondent.create")
                        for wb in webhooks:
                            send_webhook(wb, {
                                "event": "respondent.create",
                                "timestamp": timezone.now().isoformat(),
                                "data": {
                                    "respondent_id": str(respondent.id),
                                    "name": respondent.name,
                                    "email": respondent.email,
                                    "phone": respondent.phone,
                                    "team_id": str(team.id),
                                    "source": "excel_import"
                                },
                            })
                    except Exception as e:
                        errors.append({
                            'row': idx,
                            'error': str(e)
                        })
                        error_count += 1
            return Response({
                'message': 'Import selesai',
                'success_count': success_count,
                'error_count': error_count,
                'errors': errors[:10]  # Batasi hanya 10 error pertama
            }, status=status.HTTP_200_OK)
        
        except Exception as e:
            return Response(
                {'error': f'Gagal membaca file Excel: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=False, methods=['get'], url_path='download-template')
    def download_template(self, request):
        #download template excel untuk import respondent
        #buat workbook baru
        workbook = openpyxl.Workbook()
        sheet = workbook.active
        sheet.title = "Respondents"

        #header
        headers = ['Name', 'Email', 'Phone']
        sheet.append(headers)

        #contoh data
        sheet.append(['Example', 'example1@gmail.com', '09784754879'])
        sheet.append(['example2', 'example2@gmail.com', '657263819'])

        #style header 
        for cell in sheet[1]:
            cell.font = openpyxl.styles.Font(bold=True)
            cell.fill = openpyxl.styles.PatternFill(start_color= "CCE5FF", end_color="CCE5FF", fill_type="solid")
        
        #auto width colom
        for column in sheet.columns:
            max_length = 0
            column = list(column)
            for cell in column:
                try:
                    if len(str(cell.value)) > max_length:
                        max_length = len(cell.value)
                except:
                    pass
            adjusted_width = (max_length + 2)
            sheet.column_dimensions[column[0].column_letter].width=adjusted_width

        #save to byitesIO
        output = BytesIO()
        workbook.save(output)
        output.seek(0)
        
        response = HttpResponse(
            output.getvalue(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        response['Content-Disposition'] = 'attachment; filename="respondent_template.xlsx"'

        return response
    

    def _get_user_teams(self):
        owner_teams_ids = Team.objects.filter(owner=self.request.user).values_list("id", flat=True)
        member_teams_ids = TeamMember.objects.filter(user=self.request.user).values_list("team_id", flat=True)
        return list(owner_teams_ids) + list(member_teams_ids)