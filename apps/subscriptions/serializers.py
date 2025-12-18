from rest_framework import serializers
from .models import Subscription, SubscriptionTransaction

class SubscriptionSerializer(serializers.ModelSerializer):
    team_name = serializers.CharField(source="team.name", read_only=True)

    class Meta:
        model = Subscription
        fields = [
            "id",
            "team",
            "team_name",
            "package",
            "billing_cycle",
            "active",
            "started_at",
            "expires_at",
            "last_payment_at",
            "next_billing_at",
        ]
        read_only_fields = ["team", "started_at", "last_payment_at", "next_billing_at"]

class SubscriptionTransactionSerializer(serializers.ModelSerializer):
    team_name = serializers.CharField(source="subscription.team.name_team", read_only=True)
    previous_package_display = serializers.SerializerMethodField()
    new_package_display = serializers.SerializerMethodField()
    transaction_type_display = serializers.CharField(source="get_transaction_type_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = SubscriptionTransaction
        fields = [
            "id",
            "subscription",
            "team_name",
            "transaction_type",
            "transaction_type_display",
            "status",
            "status_display",
            "previous_package",
            "previous_package_display",
            "new_package",
            "new_package_display",
            "previous_billing_cycle",
            "new_billing_cycle",
            "amount",
            "currency",
            "payment_method",
            "invoice_id",
            "invoice_url",
            "external_id",
            "created_at",
            "completed_at",
            "expires_at",
            "description",
            "metadata",
        ]
        read_only_fields = [
            "subscription",
            "created_at",
            "completed_at",
        ]
    
    def get_previous_package_display(self, obj):
        if obj.previous_package:
            return obj.previous_package.title()
        return None
    
    def get_new_package_display(self, obj):
        return obj.new_package.title()

class SubscriptionWithTransactionSerializer(serializers.ModelSerializer):
    team_name = serializers.CharField(source="team.name_team", read_only=True)
    recent_transactions = serializers.SerializerMethodField()

    class Meta:
        model = Subscription
        fields = [
            "id",
            "team",
            "team_name",
            "package",
            "billing_cycle",
            "active",
            "started_at",
            "expires_at",
            "last_payment_at",
            "next_billing_at",
            "recent_transactions",
        ]
    def get_recent_transactions(self, obj):
        transactions = obj.transactions.all()[:5]
        return SubscriptionTransactionSerializer(transactions, many=True).data