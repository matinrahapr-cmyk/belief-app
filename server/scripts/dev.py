"""Run everything locally for testing: python scripts/dev.py

- Login codes are printed in this terminal (no real SMS).
- Payments go to the Zarinpal sandbox only if ZARINPAL_MERCHANT is set.
- Serves the built app from ../web/dist (run `npm run build` in web/ first).
"""
import os

import _env  # noqa: F401
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
os.environ.setdefault("SECRET_KEY", "dev-only-not-secret")
os.environ.setdefault("SMS_PROVIDER", "console")
os.environ.setdefault("OTP_RESEND_S", "5")
os.environ.setdefault("PUBLIC_URL", "http://127.0.0.1:5000")
os.environ.setdefault("VAR_DIR", str(ROOT / "var-dev"))
os.environ.setdefault("WEB_DIR", str(ROOT.parent / "web" / "dist"))

from app import create_app  # noqa: E402

app = create_app(TESTING=True)
app.run(host="127.0.0.1", port=5000, debug=True)
