"""Run everything locally for testing: python scripts/dev.py   (add --lan to open it from a phone on the same Wi-Fi)

- Login codes are printed in this terminal (no real SMS).
- Payments go to the Zarinpal sandbox only if ZARINPAL_MERCHANT is set.
- Serves the built app from ../web/dist (run `npm run build` in web/ first).
"""
import os
import socket
import sys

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
lan = "--lan" in sys.argv
if lan:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
    except OSError:
        ip = "YOUR-COMPUTER-IP"
    finally:
        s.close()
    print(f"\n  On your phone (same Wi-Fi): http://{ip}:5000\n"
          "  Note: plain http on a LAN is not a secure context, so saving notes and the mic do not work there.\n"
          "  Use an https address (the test subdomain on the host) for a full test.\n")
app.run(host="0.0.0.0" if lan else "127.0.0.1", port=5000, debug=not lan)
