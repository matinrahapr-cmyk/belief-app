"""Admin panel: course content and subscribers. Server-rendered, Persian, RTL."""
import json
import re
import secrets
import time
from functools import wraps
from pathlib import Path

from flask import (Blueprint, abort, current_app, flash, redirect, render_template, request,
                   session, url_for)
from werkzeug.security import check_password_hash

from . import access
from .db import audit, get_db, now

bp = Blueprint("admin", __name__, url_prefix="/admin", template_folder="templates")
ROLES = {"owner": {"content", "subscribers", "settings"},
         "editor": {"content"},
         "support": {"subscribers"}}
AUDIO_EXT = {".m4a", ".mp3", ".aac", ".mp4"}


def _csrf_token():
    if "csrf" not in session:
        session["csrf"] = secrets.token_urlsafe(24)
    return session["csrf"]


@bp.app_context_processor
def inject():
    return {"csrf_token": _csrf_token, "admin_user": session.get("admin"),
            "fmt_date": fmt_date, "fmt_rial": lambda n: f"{n:,}"}


def fmt_date(ts):
    return time.strftime("%Y-%m-%d %H:%M", time.localtime(ts)) if ts else "—"


@bp.before_request
def guard():
    if request.method == "POST":
        sent, expected = request.form.get("csrf"), session.get("csrf")
        if not sent or not expected or not secrets.compare_digest(sent, expected):
            abort(400)
    if request.endpoint in ("admin.login",):
        return None
    started = session.get("admin_at", 0)
    if not session.get("admin") or time.time() - started > current_app.config["ADMIN_SESSION_HOURS"] * 3600:
        session.pop("admin", None)
        return redirect(url_for("admin.login"))
    return None


def need(perm):
    def deco(fn):
        @wraps(fn)
        def wrapper(*a, **kw):
            if perm not in ROLES.get(session.get("admin_role"), set()):
                abort(403)
            return fn(*a, **kw)
        return wrapper
    return deco


@bp.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "GET":
        return render_template("admin/login.html")
    db = get_db()
    cfg = current_app.config
    user = request.form.get("username", "").strip()
    ip = request.remote_addr or ""
    since = now() - cfg["ADMIN_LOCK_MINUTES"] * 60
    fails = db.execute("SELECT COUNT(*) FROM admin_login_failures WHERE (username=? OR ip=?) AND at>?",
                       (user, ip, since)).fetchone()[0]
    if fails >= cfg["ADMIN_LOCK_FAILS"]:
        flash("به‌خاطر تلاش‌های ناموفق، ورود چند دقیقه قفل است.")
        return render_template("admin/login.html"), 429
    row = db.execute("SELECT * FROM admins WHERE username=?", (user,)).fetchone()
    if row is None or not check_password_hash(row["password_hash"], request.form.get("password", "")):
        db.execute("INSERT INTO admin_login_failures(username,ip,at) VALUES (?,?,?)", (user, ip, now()))
        db.commit()
        flash("نام کاربری یا رمز درست نیست.")
        return render_template("admin/login.html"), 401
    session.clear()
    session.update(admin=row["username"], admin_role=row["role"], admin_at=time.time())
    return redirect(url_for("admin.dashboard"))


@bp.post("/logout")
def logout():
    session.clear()
    return redirect(url_for("admin.login"))


@bp.get("/")
def dashboard():
    db = get_db()
    t = now()
    day = 86400
    stats = {
        "users": db.execute("SELECT COUNT(*) FROM users").fetchone()[0],
        "new_7d": db.execute("SELECT COUNT(*) FROM users WHERE created_at>?", (t - 7 * day,)).fetchone()[0],
        "in_trial": db.execute("SELECT COUNT(*) FROM users u WHERE trial_ends_at>? AND NOT EXISTS"
                               " (SELECT 1 FROM subscriptions s WHERE s.user_id=u.id AND s.ends_at>?)",
                               (t, t)).fetchone()[0],
        "subscribed": db.execute("SELECT COUNT(DISTINCT user_id) FROM subscriptions WHERE ends_at>?",
                                 (t,)).fetchone()[0],
        "paid_users": db.execute("SELECT COUNT(DISTINCT user_id) FROM payments WHERE status='paid'").fetchone()[0],
        "revenue_30d": db.execute("SELECT COALESCE(SUM(amount_rial),0) FROM payments WHERE status='paid'"
                                  " AND paid_at>?", (t - 30 * day,)).fetchone()[0],
    }
    trial_done = db.execute("SELECT COUNT(*) FROM users WHERE trial_ends_at<=?", (t,)).fetchone()[0]
    stats["conversion"] = f"{100 * stats['paid_users'] / trial_done:.0f}%" if trial_done else "—"
    return render_template("admin/dashboard.html", s=stats)


# ---------- subscribers ----------

@bp.get("/users")
@need("subscribers")
def users():
    db = get_db()
    q = re.sub(r"\D", "", request.args.get("q", ""))
    rows = db.execute("SELECT * FROM users WHERE phone LIKE ? ORDER BY created_at DESC LIMIT 200",
                      (f"%{q}%",)).fetchall()
    items = [{**dict(r), **access.status(r["id"])} for r in rows]
    return render_template("admin/users.html", users=items, q=q)


@bp.get("/users/<int:uid>")
@need("subscribers")
def user_detail(uid):
    db = get_db()
    u = db.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone() or abort(404)
    pays = db.execute("SELECT p.*, pl.title AS plan FROM payments p JOIN plans pl ON pl.id=p.plan_id"
                      " WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()
    subs = db.execute("SELECT * FROM subscriptions WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()
    return render_template("admin/user.html", u=u, st=access.status(uid), pays=pays, subs=subs)


@bp.post("/users/<int:uid>/grant")
@need("subscribers")
def user_grant(uid):
    days = int(request.form.get("days", "0") or 0)
    if not 1 <= days <= 3650:
        abort(400)
    note = request.form.get("note", "")[:200]
    end = access.grant(uid, days, "admin", note=note)
    audit(session["admin"], "grant", f"user={uid} days={days} until={end} {note}")
    get_db().commit()
    flash(f"{days} روز اضافه شد.")
    return redirect(url_for("admin.user_detail", uid=uid))


@bp.post("/users/<int:uid>/block")
@need("subscribers")
def user_block(uid):
    blocked = 1 if request.form.get("blocked") == "1" else 0
    db = get_db()
    db.execute("UPDATE users SET blocked=? WHERE id=?", (blocked, uid))
    if blocked:
        db.execute("DELETE FROM sessions WHERE user_id=?", (uid,))
    audit(session["admin"], "block" if blocked else "unblock", f"user={uid}")
    db.commit()
    return redirect(url_for("admin.user_detail", uid=uid))


@bp.get("/payments")
@need("subscribers")
def payments():
    rows = get_db().execute("SELECT p.*, u.phone, pl.title AS plan FROM payments p JOIN users u ON u.id=p.user_id"
                            " JOIN plans pl ON pl.id=p.plan_id ORDER BY p.created_at DESC LIMIT 300").fetchall()
    return render_template("admin/payments.html", pays=rows)


@bp.route("/plans", methods=["GET", "POST"])
@need("settings")
def plans():
    db = get_db()
    if request.method == "POST":
        for p in db.execute("SELECT id FROM plans").fetchall():
            pid = p["id"]
            db.execute("UPDATE plans SET title=?, days=?, price_rial=?, active=? WHERE id=?",
                       (request.form[f"title_{pid}"], int(request.form[f"days_{pid}"]),
                        int(request.form[f"price_{pid}"]), 1 if request.form.get(f"active_{pid}") else 0, pid))
        audit(session["admin"], "plans", json.dumps(request.form.to_dict(), ensure_ascii=False)[:500])
        db.commit()
        flash("پلن‌ها ذخیره شد.")
        return redirect(url_for("admin.plans"))
    return render_template("admin/plans.html", plans=db.execute("SELECT * FROM plans ORDER BY sort").fetchall())


# ---------- course content ----------

@bp.get("/course")
@need("content")
def course():
    db = get_db()
    phases = []
    for p in db.execute("SELECT * FROM phases ORDER BY sort, id").fetchall():
        sess = db.execute("SELECT s.*, (SELECT COUNT(*) FROM lessons l WHERE l.session_id=s.id) AS n,"
                          " (SELECT COUNT(*) FROM lessons l WHERE l.session_id=s.id AND l.audio_file IS NULL) AS no_audio"
                          " FROM course_sessions s WHERE phase_id=? ORDER BY sort, id", (p["id"],)).fetchall()
        phases.append({"p": p, "sessions": sess})
    v = db.execute("SELECT value FROM meta WHERE key='course_version'").fetchone()
    return render_template("admin/course.html", phases=phases, version=v["value"] if v else "0")


def _code(s):
    s = (s or "").strip()
    if not re.fullmatch(r"[a-z0-9\-]{1,40}", s):
        abort(400, "شناسه فقط حروف کوچک انگلیسی، عدد و خط تیره")
    return s


@bp.post("/course/phase")
@need("content")
def phase_save():
    db = get_db()
    pid = request.form.get("id")
    vals = (request.form["title"], int(request.form.get("sort") or 0), 1 if request.form.get("published") else 0)
    if pid:
        db.execute("UPDATE phases SET title=?, sort=?, published=? WHERE id=?", (*vals, pid))
    else:
        db.execute("INSERT INTO phases(title,sort,published,code) VALUES (?,?,?,?)",
                   (*vals, _code(request.form["code"])))
    audit(session["admin"], "phase", request.form.get("code") or pid)
    db.commit()
    return redirect(url_for("admin.course"))


@bp.route("/course/session/<int:sid>", methods=["GET", "POST"])
@bp.route("/course/session/new/<int:phase_id>", methods=["GET", "POST"], defaults={"sid": None})
@need("content")
def session_edit(sid, phase_id=None):
    db = get_db()
    s = db.execute("SELECT * FROM course_sessions WHERE id=?", (sid,)).fetchone() if sid else None
    if request.method == "POST":
        ex = request.form.get("exercise_json", "").strip()
        if ex:
            try:
                json.loads(ex)
            except ValueError:
                flash("JSON تمرین معتبر نیست.")
                return render_template("admin/session.html", s=request.form, lessons=[], phase_id=phase_id), 400
        vals = (request.form["title"], int(request.form.get("sort") or 0), 1 if request.form.get("is_free") else 0,
                int(request.form.get("min_hours_after_prev") or 0), ex, 1 if request.form.get("published") else 0)
        if s:
            db.execute("UPDATE course_sessions SET title=?, sort=?, is_free=?, min_hours_after_prev=?,"
                       " exercise_json=?, published=? WHERE id=?", (*vals, sid))
        else:
            sid = db.execute("INSERT INTO course_sessions(title,sort,is_free,min_hours_after_prev,exercise_json,"
                             "published,phase_id,code) VALUES (?,?,?,?,?,?,?,?)",
                             (*vals, phase_id, _code(request.form["code"]))).lastrowid
        audit(session["admin"], "session", str(sid))
        db.commit()
        flash("جلسه ذخیره شد.")
        return redirect(url_for("admin.session_edit", sid=sid))
    lessons = db.execute("SELECT * FROM lessons WHERE session_id=? ORDER BY sort, id", (sid,)).fetchall() if sid else []
    return render_template("admin/session.html", s=s, lessons=lessons, phase_id=phase_id)


@bp.route("/course/lesson/<int:lid>", methods=["GET", "POST"])
@bp.route("/course/lesson/new/<int:session_id>", methods=["GET", "POST"], defaults={"lid": None})
@need("content")
def lesson_edit(lid, session_id=None):
    db = get_db()
    l = db.execute("SELECT * FROM lessons WHERE id=?", (lid,)).fetchone() if lid else None
    if request.method == "POST":
        vals = (request.form["title"], int(request.form.get("sort") or 0), request.form.get("body", ""),
                int(request.form["duration_sec"]) if request.form.get("duration_sec") else None)
        if l:
            db.execute("UPDATE lessons SET title=?, sort=?, body=?, duration_sec=COALESCE(?,duration_sec) WHERE id=?",
                       (*vals, lid))
            code = l["code"]
        else:
            code = _code(request.form["code"])
            lid = db.execute("INSERT INTO lessons(title,sort,body,duration_sec,session_id,code) VALUES (?,?,?,?,?,?)",
                             (*vals, session_id, code)).lastrowid
        f = request.files.get("audio")
        if f and f.filename:
            ext = Path(f.filename).suffix.lower()
            if ext not in AUDIO_EXT:
                abort(400, "فرمت صوت پشتیبانی نمی‌شود")
            name = f"{code}-{secrets.token_hex(4)}{ext}"
            dest = current_app.config["AUDIO_DIR"] / name
            f.save(dest)
            old = l["audio_file"] if l else None
            db.execute("UPDATE lessons SET audio_file=?, audio_bytes=? WHERE id=?", (name, dest.stat().st_size, lid))
            if old and old != name:
                (current_app.config["AUDIO_DIR"] / old).unlink(missing_ok=True)
        audit(session["admin"], "lesson", code)
        db.commit()
        flash("درس ذخیره شد.")
        return redirect(url_for("admin.lesson_edit", lid=lid))
    return render_template("admin/lesson.html", l=l, session_id=session_id or (l["session_id"] if l else None))


@bp.post("/course/publish")
@need("content")
def publish():
    """Bump the course version so apps fetch the changes."""
    db = get_db()
    v = db.execute("SELECT value FROM meta WHERE key='course_version'").fetchone()
    nv = int(v["value"]) + 1 if v else 1
    db.execute("INSERT INTO meta(key,value) VALUES ('course_version',?) ON CONFLICT(key) DO UPDATE SET value=?",
               (str(nv), str(nv)))
    audit(session["admin"], "publish", str(nv))
    db.commit()
    flash(f"نسخهٔ {nv} منتشر شد.")
    return redirect(url_for("admin.course"))


@bp.get("/audit")
@need("settings")
def audit_log():
    rows = get_db().execute("SELECT * FROM audit_log ORDER BY at DESC LIMIT 300").fetchall()
    return render_template("admin/audit.html", rows=rows)
