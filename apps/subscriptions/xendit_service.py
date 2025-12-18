import requests
import base64
from django.conf import settings

def create_xendit_invoice(external_id, amount, payer_email, description):
    """
    Membuat invoice Xendit dengan format yang benar
    """
    url = f"{settings.XENDIT_BASE_URL}/v2/invoices"
    
    # API Key dari Xendit harus di-encode dengan format: "api_key:"
    # Perhatikan: ada colon (:) setelah api_key, dan tidak ada password
    api_key = settings.XENDIT_SECRET_KEY.strip()
    
    # Encode API key dalam format base64
    credentials = f"{api_key}:"
    encoded_credentials = base64.b64encode(credentials.encode()).decode()
    
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Basic {encoded_credentials}",
    }
    
    # Data invoice dengan field yang lebih lengkap
    data = {
        "external_id": external_id,
        "amount": amount,
        "payer_email": payer_email,
        "description": description,
        "invoice_duration": 86400,  # 24 jam dalam detik
        "success_redirect_url": "http://localhost:3000/subscription/{team_id}/payment/success",
        "failure_redirect_url": "http://localhost:3000/subscription/{team_id}/payment/failed",
        "currency": "IDR",  # Pastikan currency sesuai
        "should_send_email": True,  # Kirim email notifikasi
    }
    
    try:
        print(f"🔄 Mengirim request ke: {url}")
        print(f"📧 Email payer: {payer_email}")
        print(f"💰 Amount: {amount}")
        
        response = requests.post(url, json=data, headers=headers)
        
        # Log response untuk debugging
        print(f"📥 Status Code: {response.status_code}")
        
        if response.status_code != 200:
            print(f"❌ Xendit Error Response:")
            print(f"   Status: {response.status_code}")
            print(f"   Body: {response.text}")
            
            # Coba parse error message dari Xendit
            try:
                error_data = response.json()
                error_message = error_data.get('message', response.text)
                print(f"   Error Message: {error_message}")
            except:
                pass
        
        response.raise_for_status()
        result = response.json()
        print(f"✅ Invoice berhasil dibuat: {result.get('id')}")
        return result
        
    except requests.exceptions.HTTPError as e:
        print(f"❌ HTTP Error: {e}")
        print(f"   Response: {e.response.text if hasattr(e, 'response') else 'No response'}")
        raise
    except Exception as e:
        print(f"❌ Unexpected Error: {str(e)}")
        raise