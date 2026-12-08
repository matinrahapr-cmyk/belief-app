"""Settings come from environment variables, loaded from .env by passenger_wsgi.py."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _int(name, default):
    return int(os.environ.get(name, default))


class Config:
    def __init__(self, **overrides):
        self.VAR_DIR = Path(os.environ.get("VAR_DIR", BASE_DIR / "var"))
        self.DATABASE = Path(os.environ.get("DATABASE", self.VAR_DIR / "app.sqlite"))
        self.AUDIO_DIR = Path(os.environ.get("AUDIO_DIR", self.VAR_DIR / "audio"))
        self.WEB_DIR = Path(os.environ.get("WEB_DIR", BASE_DIR / "web"))  # built PWA (dist)
        self.SECRET_KEY = os.environ.get("SECRET_KEY", "")
        self.PUBLIC_URL = os.environ.get("PUBLIC_URL", "http://localhost:5000").rstrip("/")
        self.TRIAL_DAYS = _int("TRIAL_DAYS", 10)
        self.OTP_TTL_S = _int("OTP_TTL_S", 120)
        self.OTP_RESEND_S = _int("OTP_RESEND_S", 60)
        self.OTP_MAX_ATTEMPTS = _int("OTP_MAX_ATTEMPTS", 5)
        self.OTP_MAX_PER_IP_HOUR = _int("OTP_MAX_PER_IP_HOUR", 10)
        self.SMS_PROVIDER = os.environ.get("SMS_PROVIDER", "console")  # console | kavenegar | melipayamak
        self.SMS_API_KEY = os.environ.get("SMS_API_KEY", "")
        self.SMS_TEMPLATE = os.environ.get("SMS_TEMPLATE", "")      # kavenegar verify template / melipayamak bodyId
        self.SMS_USERNAME = os.environ.get("SMS_USERNAME", "")
        self.SMS_PASSWORD = os.environ.get("SMS_PASSWORD", "")
        self.ZARINPAL_MERCHANT = os.environ.get("ZARINPAL_MERCHANT", "")
        self.ZARINPAL_SANDBOX = os.environ.get("ZARINPAL_SANDBOX", "1") == "1"
        self.AUDIO_URL_TTL_S = _int("AUDIO_URL_TTL_S", 6 * 3600)
        self.ADMIN_SESSION_HOURS = _int("ADMIN_SESSION_HOURS", 12)
        self.ADMIN_LOCK_FAILS = _int("ADMIN_LOCK_FAILS", 10)
        self.ADMIN_LOCK_MINUTES = _int("ADMIN_LOCK_MINUTES", 15)
        self.MAX_CONTENT_LENGTH = _int("MAX_UPLOAD_MB", 200) * 1024 * 1024
        self.TESTING = False
        for k, v in overrides.items():
            setattr(self, k, v)
