"""Send the login code. 'console' only logs it, for local runs and tests."""
import logging

import requests
from flask import current_app

log = logging.getLogger(__name__)
SENT = []  # used by tests with the console provider


def send_code(phone: str, code: str) -> bool:
    cfg = current_app.config
    provider = cfg["SMS_PROVIDER"]
    try:
        if provider == "console":
            SENT.append((phone, code))
            log.warning("OTP for %s: %s", phone, code)
            return True
        if provider == "kavenegar":
            url = f"https://api.kavenegar.com/v1/{cfg['SMS_API_KEY']}/verify/lookup.json"
            r = requests.post(url, data={"receptor": phone, "token": code,
                                         "template": cfg["SMS_TEMPLATE"]}, timeout=10)
            return r.ok and r.json().get("return", {}).get("status") == 200
        if provider == "melipayamak":
            url = "https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber"
            r = requests.post(url, data={"username": cfg["SMS_USERNAME"], "password": cfg["SMS_PASSWORD"],
                                         "to": phone, "bodyId": cfg["SMS_TEMPLATE"], "text": code}, timeout=10)
            return r.ok and str(r.json().get("RetStatus")) == "1"
    except Exception:  # network trouble must not crash the request
        log.exception("SMS send failed")
        return False
    raise ValueError(f"unknown SMS_PROVIDER {provider}")
