"""Login with a one-time SMS code; bearer tokens for the app."""
import hashlib
import hmac
import secrets
from functools import wraps

from flask import current_app, g, jsonify, request

from .db import get_db, now
from .access import DAY


def _hash(value: str) -> str:
    key = current_app.config["SECRET_KEY"].encode()
    return hmac.new(key, value.encode(), hashlib.sha256).hexdigest()


def client_ip() -> str:
    # Passenger sets REMOTE_ADDR to the real client; X-Forwarded-For can be forged by the client.
    return request.remote_addr or ""


def request_code(phone: str):
    """Create and return a code, or (None, reason) when rate limited."""
    cfg = current_app.config
    db = get_db()
    t = now()
    last = db.execute("SELECT created_at FROM otp_codes WHERE phone=? ORDER BY created_at DESC LIMIT 1",
                      (phone,)).fetchone()
    if last and t - last["created_at"] < cfg["OTP_RESEND_S"]:
        return None, "wait"
    ip = client_ip()
    n = db.execute("SELECT COUNT(*) FROM otp_codes WHERE ip=? AND created_at>?", (ip, t - 3600)).fetchone()[0]
    if n >= cfg["OTP_MAX_PER_IP_HOUR"]:
        return None, "too_many"
    code = f"{secrets.randbelow(100000):05d}"
    db.execute("INSERT INTO otp_codes(phone,code_hash,created_at,expires_at,ip) VALUES (?,?,?,?,?)",
               (phone, _hash(phone + ":" + code), t, t + cfg["OTP_TTL_S"], ip))
    db.commit()
    return code, None


def verify_code(phone: str, code: str):
    """Return (user_id, token) when the code is right, else (None, reason)."""
    cfg = current_app.config
    db = get_db()
    t = now()
    row = db.execute("SELECT * FROM otp_codes WHERE phone=? AND used=0 ORDER BY created_at DESC LIMIT 1",
                     (phone,)).fetchone()
    if row is None or row["expires_at"] < t:
        return None, "expired"
    if row["attempts"] >= cfg["OTP_MAX_ATTEMPTS"]:
        return None, "too_many"
    if not hmac.compare_digest(row["code_hash"], _hash(phone + ":" + str(code).strip())):
        db.execute("UPDATE otp_codes SET attempts=attempts+1 WHERE id=?", (row["id"],))
        db.commit()
        return None, "wrong"
    db.execute("UPDATE otp_codes SET used=1 WHERE id=?", (row["id"],))
    user = db.execute("SELECT id FROM users WHERE phone=?", (phone,)).fetchone()
    if user is None:
        # The free trial is tied to the phone number, so it starts once per number.
        cur = db.execute("INSERT INTO users(phone,created_at,trial_ends_at) VALUES (?,?,?)",
                         (phone, t, t + cfg["TRIAL_DAYS"] * DAY))
        user_id = cur.lastrowid
    else:
        user_id = user["id"]
    token = secrets.token_urlsafe(32)
    db.execute("INSERT INTO sessions(token_hash,user_id,created_at,last_seen_at) VALUES (?,?,?,?)",
               (_hash(token), user_id, t, t))
    db.commit()
    return user_id, token


def logout(token: str):
    db = get_db()
    db.execute("DELETE FROM sessions WHERE token_hash=?", (_hash(token),))
    db.commit()


def _bearer():
    h = request.headers.get("Authorization", "")
    return h[7:] if h.startswith("Bearer ") else None


def current_user_id():
    token = _bearer()
    if not token:
        return None
    db = get_db()
    row = db.execute("SELECT user_id, last_seen_at FROM sessions WHERE token_hash=?", (_hash(token),)).fetchone()
    if row is None:
        return None
    if now() - row["last_seen_at"] > 3600:
        db.execute("UPDATE sessions SET last_seen_at=? WHERE token_hash=?", (now(), _hash(token)))
        db.commit()
    return row["user_id"]


def login_required(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        uid = current_user_id()
        if uid is None:
            return jsonify(error="unauthorized"), 401
        g.user_id = uid
        return fn(*a, **kw)
    return wrapper
