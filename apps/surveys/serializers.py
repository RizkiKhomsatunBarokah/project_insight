from rest_framework import serializers
from .models import Survey, Question, Option, SurveyTheme
from django.utils import timezone
from datetime import datetime
from apps.subscriptions.utils import get_subscription_rules
from django.db.models import Min, Max

class OptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Option
        fields = ["id", "question", "option_text"]
    
class QuestionSerializer(serializers.ModelSerializer):
    options = OptionSerializer(many=True, read_only=True) #setiap question bisa memiliki banyak option
    condition_question_text = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Question
        fields = ["id", "question_text", "question_type", "order", "survey", "options",
                  #conditional logik
                  "has_condition", "condition_question", "condition_question_text", "condition_operator", "condition_value"
        ]
    
    def get_condition_question_text(self, obj):
        #menampilkan text dari pertanyaan kondisi
        if obj.condition_question:
            return obj.condition_question.question_text
        return None
    
    def validate(self, data):
        survey = data.get("survey") or (self.instance.survey if self.instance else None)
        new_order = data.get("order")

        #validasi conditional logik
        has_condition = data.get("has_condition", False)
        condition_question = data.get("condition_question")
        condition_operator = data.get("condition_operator")
        condition_value = data.get("condition_value")

        if has_condition:
            #cek apakah tim memiliki akses ke fitur ini
            if survey:
                rules = get_subscription_rules(survey.team)
                if not rules.get("conditional_logic", False):
                    raise serializers.ValidationError({
                        "has_condition": "Fitur Conditional Logic tidak tersedia pada paket anda. Upgrade ke paket Pro atau Enterprise."
                    })
            
            #validasi field yang diperlukan
            if not condition_question:
                raise serializers.ValidationError({
                    "condition_question": "Pertanyaan kondisi harus dipilih jika menggunakan conditional logic."
                })
            
            if not condition_operator:
                raise serializers.ValidationError({
                    "condition_operator": "Operator kondisi harus di isi"
                })
            

            if condition_value is None:
                raise serializers.ValidationError({"condition_value": "Nilai kondisi harus di isi"})
            
            #validasi pertanyaan kondisi harus sebelum pertanyaan ini
            if condition_question.survey != survey:
                raise serializers.ValidationError({"condition_question": "Pertanyaan kondisi harus dari survey yang sama"})
            
            current_order = data.get("order") or (self.instance.order if self.instance else None)
            if current_order and condition_question.order >= current_order:
                raise serializers.ValidationError({"condition_question": "Pertanyaan kondisi harus berada sebelum pertanyaan ini"})
            
            #tidak boleh circular dependency
            if self.instance and condition_question.id == self.instance.id:
                raise serializers.ValidationError({"condition_question": "Pertanyaan tidak boleh bergantung pada dirinya sendiri"})
            
        return data
    
class SurveySerializer(serializers.ModelSerializer):
    questions = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()

    class Meta:
        model = Survey
        fields = ["id", "team", "title", "description", "status", "distribution_type", "start_date", "end_date", "created_at", "questions"]
        read_only_fields = ["id","created_at"]
        extra_kwargs = {
            'start_date': {'required': False, 'allow_null': True},
            'end_date': {'required': False, 'allow_null':True},
        }
    
    def validate_start_date(self, value):
        if value is None:
            return value
        
        if timezone.is_naive(value):
            value = timezone.make_aware(value, timezone.get_current_timezone())
        return value
    def validate_end_date(self, value):
        if value is None:
            return value
        
        if timezone.is_naive(value):
            value = timezone.make_aware(value, timezone.get_current_timezone())
        return value
    
    def get_status(self, obj):
        return obj.get_status()
    
    def get_questions(self, obj):
        questions = obj.questions.order_by("order")  # pakai related_name dari model
        return QuestionSerializer(questions, many=True).data


class OptionRespondentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Option
        fields = ["id", "option_text"]

class QuestionRespondentSerializer(serializers.ModelSerializer):
    options = OptionRespondentSerializer(many=True, read_only=True)
    class Meta:
        model = Question
        fields = ["id","question_text", "question_type", "order", "options",
                  "has_condition", "condition_question", "condition_operator", "condition_value"
        ]

class SurveyRespondentSerializer(serializers.ModelSerializer):
    questions = serializers.SerializerMethodField()
    class Meta:
        model = Survey
        fields = ["id","title", "start_date", "end_date", "questions"]
    def get_questions(self, obj):
        questions = obj.questions.order_by("order")
        return QuestionRespondentSerializer(questions, many=True).data


class SurveyThemeSerializer(serializers.ModelSerializer):
    logo = serializers.SerializerMethodField()

    class Meta:
        model = SurveyTheme
        fields = "__all__"
        read_only_fields = ["survey"]
    
    def get_logo(self, obj):
        if obj.logo:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.logo.url)
            return obj.logo.url
        return None