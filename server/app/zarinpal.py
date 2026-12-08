"""Zarinpal payment gateway, REST v4."""
import requests
from flask import current_app


def _base():
    return "https://sandbox.zarinpal.com" if current_app.config["ZARINPAL_SANDBOX"] else "https://payment.zarinpal.com"


def request_payment(amount_rial: int, callback_url: str, description: str, mobile: str):
    """Return (authority, pay_url) or (None, error)."""
    r = requests.post(f"{_base()}/pg/v4/payment/request.json", json={
        "merchant_id": current_app.config["ZARINPAL_MERCHANT"],
        "amount": amount_rial, "currency": "IRR",
        "callback_url": callback_url, "description": description,
        "metadata": {"mobile": mobile},
    }, timeout=15)
    data = (r.json() or {}).get("data") or {}
    if data.get("code") == 100 and data.get("authority"):
        return data["authority"], f"{_base()}/pg/StartPay/{data['authority']}"
    return None, str((r.json() or {}).get("errors") or r.status_code)


def verify_payment(amount_rial: int, authority: str):
    """Return (ok, ref_id). Code 101 means it was already verified."""
    r = requests.post(f"{_base()}/pg/v4/payment/verify.json", json={
        "merchant_id": current_app.config["ZARINPAL_MERCHANT"],
        "amount": amount_rial, "authority": authority,
    }, timeout=15)
    data = (r.json() or {}).get("data") or {}
    if data.get("code") in (100, 101):
        return True, str(data.get("ref_id", ""))
    return False, None
