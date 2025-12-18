"""
URL configuration for backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include 
from django.conf import settings
from django.conf.urls.static import static
import apps.users.urls
import apps.surveys.urls
import apps.respondents.urls
import apps.responses.urls
import apps.distributions.urls
import apps.webhooks.urls
import apps.api_keys.urls
import apps.subscriptions.urls
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView, SpectacularRedocView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include(apps.users.urls)),
    path('api/surveys/', include(apps.surveys.urls)),
    path('api/respondents/', include(apps.respondents.urls)),
    path('api/responses/', include(apps.responses.urls)),
    path('api/', include(apps.distributions.urls)),
    path('api/', include(apps.webhooks.urls)),
    path('api/apikey/', include(apps.api_keys.urls)),
    path('api/subscription/', include(apps.subscriptions.urls)),
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
