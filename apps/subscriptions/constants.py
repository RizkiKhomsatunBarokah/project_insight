SUBSCRIPTION_RULES = {
    "starter": {
        "max_surveys_per_month": 2,
        "max_responses_per_survey": 3,
        "max_team_members": 1,
        "custom_branding": False,
        "conditional_logic":False,
        "api_webhook_access":False,
        "data_export_formats":["csv"],
        "support": "komunitas",
        "extra_features": [],
    },
    
    "pro": {
        "max_surveys_per_month": 3,
        "max_responses_per_survey": 5,
        "max_team_members": 2,
        "custom_branding": True,
        "conditional_logic": True,
        "api_webhook_access": True,
        "data_export_formats": ["csv", "json"],
        "support": "email",
        "extra_features": ["add-on"],
    },

    "enterprise": {
        "max_surveys_per_month": None,
        "max_responses_per_survey": 6,
        "max_team_members": 3,
        "custom_branding": True,
        "conditional_logic": True,
        "api_webhook_access": True,
        "data_export_formats": ["csv", "json", "pdf"],
        "support": "priority",
        "extra_features": ["included"],
    }
}