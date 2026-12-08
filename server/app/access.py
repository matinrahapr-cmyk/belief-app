"""Who may use the course, and until when."""
from .db import get_db, now

DAY = 86400


def access_until(user_id: int) -> int:
    db = get_db()
    u = db.execute("SELECT trial_ends_at, blocked FROM users WHERE id=?", (user_id,)).fetchone()
    if u is None or u["blocked"]:
        return 0
    sub = db.execute("SELECT MAX(ends_at) FROM subscriptions WHERE user_id=?", (user_id,)).fetchone()[0] or 0
    return max(u["trial_ends_at"], sub)


def status(user_id: int) -> dict:
    db = get_db()
    u = db.execute("SELECT trial_ends_at, blocked FROM users WHERE id=?", (user_id,)).fetchone()
    t = now()
    until = access_until(user_id)
    has_sub = db.execute("SELECT 1 FROM subscriptions WHERE user_id=? AND ends_at>?", (user_id, t)).fetchone()
    if u["blocked"]:
        state = "blocked"
    elif has_sub:
        state = "subscribed"
    elif u["trial_ends_at"] > t:
        state = "trial"
    else:
        state = "expired"
    return {"state": state, "access_until": until, "trial_ends_at": u["trial_ends_at"],
            "days_left": max(0, -(-(until - t) // DAY)) if until > t else 0}


def has_access(user_id: int) -> bool:
    return access_until(user_id) > now()


def grant(user_id: int, days: int, source: str, payment_id=None, note: str = "") -> int:
    """Add days after whatever access the user already has; return the new end."""
    db = get_db()
    t = now()
    start = max(t, access_until(user_id))
    end = start + days * DAY
    db.execute("INSERT INTO subscriptions(user_id,source,payment_id,starts_at,ends_at,created_at,note)"
               " VALUES (?,?,?,?,?,?,?)", (user_id, source, payment_id, start, end, t, note))
    return end
