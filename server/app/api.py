import json

from flask import Blueprint, current_app, g, jsonify, redirect, request, url_for
from itsdangerous import URLSafeTimedSerializer

from . import access, auth, sms, zarinpal
from .db import get_db, now
from .phone import normalize_phone

bp = Blueprint("api", __name__, url_prefix="/api")


def _signer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="audio")


@bp.post("/auth/request-code")
def request_code():
    phone = normalize_phone((request.get_json(silent=True) or {}).get("phone", ""))
    if not phone:
        return jsonify(error="bad_phone"), 400
    code, err = auth.request_code(phone)
    if err:
        return jsonify(error=err), 429
    if not sms.send_code(phone, code):
        return jsonify(error="sms_failed"), 502
    return jsonify(ok=True, ttl=current_app.config["OTP_TTL_S"])


@bp.post("/auth/verify")
def verify():
    body = request.get_json(silent=True) or {}
    phone = normalize_phone(body.get("phone", ""))
    if not phone:
        return jsonify(error="bad_phone"), 400
    user_id, token = auth.verify_code(phone, body.get("code", ""))
    if user_id is None:
        return jsonify(error=token), 400
    return jsonify(token=token, access=access.status(user_id))


@bp.post("/auth/logout")
@auth.login_required
def logout():
    auth.logout(request.headers["Authorization"][7:])
    return jsonify(ok=True)


@bp.get("/me")
@auth.login_required
def me():
    u = get_db().execute("SELECT phone, created_at FROM users WHERE id=?", (g.user_id,)).fetchone()
    return jsonify(phone=u["phone"], created_at=u["created_at"], access=access.status(g.user_id))


@bp.get("/plans")
def plans():
    rows = get_db().execute("SELECT code,title,days,price_rial FROM plans WHERE active=1 ORDER BY sort").fetchall()
    return jsonify(plans=[dict(r) for r in rows])


@bp.get("/course")
@auth.login_required
def course():
    """Published course tree. Locked sessions show titles only, no lesson text."""
    db = get_db()
    allowed = access.has_access(g.user_id)
    out = []
    for p in db.execute("SELECT * FROM phases WHERE published=1 ORDER BY sort, id"):
        sessions = []
        for s in db.execute("SELECT * FROM course_sessions WHERE phase_id=? AND published=1 ORDER BY sort, id",
                            (p["id"],)):
            open_ = allowed or bool(s["is_free"])
            lessons = []
            for l in db.execute("SELECT * FROM lessons WHERE session_id=? ORDER BY sort, id", (s["id"],)):
                item = {"code": l["code"], "title": l["title"], "duration_sec": l["duration_sec"],
                        "has_audio": bool(l["audio_file"])}
                if open_:
                    item["body"] = l["body"]
                lessons.append(item)
            sessions.append({
                "code": s["code"], "title": s["title"], "is_free": bool(s["is_free"]), "locked": not open_,
                "min_hours_after_prev": s["min_hours_after_prev"], "lessons": lessons,
                "exercise": (json.loads(s["exercise_json"]) if s["exercise_json"] else None) if open_ else None,
            })
        out.append({"code": p["code"], "title": p["title"], "sessions": sessions})
    version = db.execute("SELECT value FROM meta WHERE key='course_version'").fetchone()
    return jsonify(version=int(version["value"]) if version else 0, phases=out, access=access.status(g.user_id))


@bp.get("/lessons/<code>/audio-url")
@auth.login_required
def audio_url(code):
    db = get_db()
    row = db.execute("SELECT l.id, l.audio_file, s.is_free FROM lessons l JOIN course_sessions s ON s.id=l.session_id"
                     " WHERE l.code=? AND s.published=1", (code,)).fetchone()
    if row is None or not row["audio_file"]:
        return jsonify(error="not_found"), 404
    if not (row["is_free"] or access.has_access(g.user_id)):
        return jsonify(error="subscription_required"), 402
    sig = _signer().dumps({"l": row["id"], "u": g.user_id})
    return jsonify(url=url_for("media.audio", sig=sig), ttl=current_app.config["AUDIO_URL_TTL_S"])


@bp.post("/pay/start")
@auth.login_required
def pay_start():
    db = get_db()
    code = (request.get_json(silent=True) or {}).get("plan")
    plan = db.execute("SELECT * FROM plans WHERE code=? AND active=1", (code,)).fetchone()
    if plan is None:
        return jsonify(error="bad_plan"), 400
    phone = db.execute("SELECT phone FROM users WHERE id=?", (g.user_id,)).fetchone()["phone"]
    cur = db.execute("INSERT INTO payments(user_id,plan_id,amount_rial,created_at) VALUES (?,?,?,?)",
                     (g.user_id, plan["id"], plan["price_rial"], now()))
    pid = cur.lastrowid
    db.commit()
    callback = current_app.config["PUBLIC_URL"] + url_for("api.pay_callback", pid=pid)
    authority, pay_url = zarinpal.request_payment(plan["price_rial"], callback, f"اشتراک {plan['title']}", phone)
    if authority is None:
        db.execute("UPDATE payments SET status='failed' WHERE id=?", (pid,))
        db.commit()
        return jsonify(error="gateway", detail=pay_url), 502
    db.execute("UPDATE payments SET authority=? WHERE id=?", (authority, pid))
    db.commit()
    return jsonify(pay_url=pay_url)


@bp.get("/pay/callback/<int:pid>")
def pay_callback(pid):
    """Zarinpal sends the user's browser here; then we send them back into the app."""
    db = get_db()
    pay = db.execute("SELECT * FROM payments WHERE id=?", (pid,)).fetchone()
    app_url = current_app.config["PUBLIC_URL"] + "/#/subscription"
    if pay is None or request.args.get("Authority") != pay["authority"]:
        return redirect(app_url + "?result=error")
    if pay["status"] == "paid":
        return redirect(app_url + "?result=ok")
    if request.args.get("Status") != "OK":
        db.execute("UPDATE payments SET status='failed' WHERE id=?", (pid,))
        db.commit()
        return redirect(app_url + "?result=cancel")
    ok, ref_id = zarinpal.verify_payment(pay["amount_rial"], pay["authority"])
    if not ok:
        db.execute("UPDATE payments SET status='failed' WHERE id=?", (pid,))
        db.commit()
        return redirect(app_url + "?result=error")
    # Guard against a double callback granting the days twice.
    cur = db.execute("UPDATE payments SET status='paid', ref_id=?, paid_at=? WHERE id=? AND status!='paid'",
                     (ref_id, now(), pid))
    if cur.rowcount:
        days = db.execute("SELECT days FROM plans WHERE id=?", (pay["plan_id"],)).fetchone()["days"]
        access.grant(pay["user_id"], days, "zarinpal", payment_id=pid)
    db.commit()
    return redirect(app_url + "?result=ok")
