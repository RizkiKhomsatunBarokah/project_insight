import hmac, hashlib, json, requests

def send_webhook(webhook, payload: dict) -> bool:
    body = json.dumps(payload).encode("utf-8")
    signature = hmac.new(
        webhook.secret.encode(), body, hashlib.sha256
    ).hexdigest()

    headers = {
        "Content-Type": "application/json",
        "X-Insight-Signature": signature,
    }

    print(f"🔔 Sending webhook to {webhook.url} | Event: {payload.get('event')}")

    try:
        response = requests.post(webhook.url, data=body, headers=headers, timeout=5)
        response.raise_for_status()
        print(f"✅ Webhook sukses ke {webhook.url} | Status: {response.status_code}")
        return True
    except requests.exceptions.RequestException as e:
        print(f"❌ Webhook gagal ke {webhook.url}: {e}")
        return False
