from rest_framework import serializers
from .models import SurveyResponse, Answer, AnswerOption
from apps.surveys.models import Option

class AnswerOptionSerializer(serializers.ModelSerializer):
    option_text = serializers.CharField(source="option.option_text", read_only=True)

    class Meta:
        model = AnswerOption
        fields = ["id", "option", "option_text"]

class AnswerSerializer(serializers.ModelSerializer):
    selected_options = AnswerOptionSerializer(many=True, read_only=True)
    selected_option_ids = serializers.PrimaryKeyRelatedField(
        queryset=Option.objects.all(),
        many=True,
        write_only=True,
        required=False,
    )
    class Meta:
        model = Answer
        fields = ["id", "question", "answer_value", "selected_options", "selected_option_ids"]

class SurveyResponseSerializer(serializers.ModelSerializer):
    answers = AnswerSerializer(many=True)
    respondent_name = serializers.CharField(source="respondent.name", read_only=True)

    class Meta:
        model = SurveyResponse
        fields = ["id", "survey", "respondent", "respondent_name", "submitted_at", "answers"]
        read_only_fields = ["submitted_at"]

    def create(self, validated_data):
        answers_data = validated_data.pop("answers", [])
        response = SurveyResponse.objects.create(**validated_data)
        for ans_data in answers_data:
            option_ids= ans_data.pop("selected_option_ids",[])
            answer = Answer.objects.create(response=response, **ans_data)

            for opt in option_ids:
                AnswerOption.objects.create(answer=answer, option=opt)
        return response