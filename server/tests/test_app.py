import re
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

from werkzeug.security import generate_password_hash

from app import create_app, sms
from app.db import connect
from app.phone import normalize_phone


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        var = Path(self.tmp.name)
        self.app = create_app(SECRET_KEY="test", TESTING=True, VAR_DIR=var, DATABASE=var / "t.sqlite",
                              AUDIO_DIR=var / "audio", WEB_DIR=var / "web", SMS_PROVIDER="console",
                              PUBLIC_URL="https://app.example", ZARINPAL_MERCHANT="m")
        self.c = self.app.test_client()
        sms.SENT.clear()

    def tearDown(self):
        self.tmp.cleanup()

    def db(self):
        conn = connect(self.app.config["DATABASE"])
        self.addCleanup(conn.close)
        return conn

    def login(self, phone="09121234567"):
        r = self.c.post("/api/auth/request-code", json={"phone": phone})
        self.assertEqual(r.status_code, 200, r.json)
        code = sms.SENT[-1][1]
        r = self.c.post("/api/auth/verify", json={"phone": phone, "code": code})
        self.assertEqual(r.status_code, 200, r.json)
        return {"Authorization": "Bearer " + r.json["token"]}

    def seed_course(self):
        conn = self.db()
        conn.execute("INSERT INTO phases(code,title,published) VALUES ('p1','فاز اول',1)")
        conn.execute("INSERT INTO course_sessions(phase_id,code,title,is_free,published) VALUES (1,'d1','روز اول',1,1)")
        conn.execute("INSERT INTO course_sessions(phase_id,code,title,published,exercise_json) VALUES"
                     " (1,'p1-s01','دادگاه باورها',1,'{\"type\":\"court\"}')")
        conn.execute("INSERT INTO lessons(session_id,code,title,body,audio_file) VALUES (1,'d1-l1','آغاز','متن آزاد','free.m4a')")
        conn.execute("INSERT INTO lessons(session_id,code,title,body,audio_file) VALUES (2,'p1-s01-l1','درس','متن پولی','paid.m4a')")
        conn.commit()
        audio = self.app.config["AUDIO_DIR"]
        (audio / "free.m4a").write_bytes(b"0123456789" * 100)
        (audio / "paid.m4a").write_bytes(b"abcdefghij" * 100)

    def expire_trial(self):
        conn = self.db()
        conn.execute("UPDATE users SET trial_ends_at=?", (int(time.time()) - 1,))
        conn.commit()


class PhoneTest(unittest.TestCase):
    def test_forms(self):
        for raw in ["09121234567", "+989121234567", "989121234567", "9121234567", "۰۹۱۲۱۲۳۴۵۶۷", "0912 123 4567"]:
            self.assertEqual(normalize_phone(raw), "09121234567", raw)
        for raw in ["", "0212345678", "0912123456", "abc"]:
            self.assertIsNone(normalize_phone(raw))


class AuthTest(Base):
    def test_login_starts_ten_day_trial(self):
        h = self.login()
        me = self.c.get("/api/me", headers=h).json
        self.assertEqual(me["access"]["state"], "trial")
        self.assertEqual(me["access"]["days_left"], 10)

    def test_trial_once_per_phone(self):
        self.login()
        self.expire_trial()
        self.app.config["OTP_RESEND_S"] = 0
        h = self.login()  # logging in again does not restart the trial
        self.assertEqual(self.c.get("/api/me", headers=h).json["access"]["state"], "expired")

    def test_wrong_code_and_lockout(self):
        self.c.post("/api/auth/request-code", json={"phone": "09121234567"})
        for _ in range(5):
            r = self.c.post("/api/auth/verify", json={"phone": "09121234567", "code": "xxxxx"})
            self.assertEqual(r.json["error"], "wrong")
        good = sms.SENT[-1][1]
        r = self.c.post("/api/auth/verify", json={"phone": "09121234567", "code": good})
        self.assertEqual(r.json["error"], "too_many")

    def test_resend_wait(self):
        self.c.post("/api/auth/request-code", json={"phone": "09121234567"})
        r = self.c.post("/api/auth/request-code", json={"phone": "09121234567"})
        self.assertEqual(r.status_code, 429)

    def test_code_single_use(self):
        self.c.post("/api/auth/request-code", json={"phone": "09121234567"})
        code = sms.SENT[-1][1]
        self.c.post("/api/auth/verify", json={"phone": "09121234567", "code": code})
        r = self.c.post("/api/auth/verify", json={"phone": "09121234567", "code": code})
        self.assertEqual(r.status_code, 400)

    def test_requires_token(self):
        self.assertEqual(self.c.get("/api/me").status_code, 401)
        self.assertEqual(self.c.get("/api/me", headers={"Authorization": "Bearer nope"}).status_code, 401)

    def test_logout(self):
        h = self.login()
        self.c.post("/api/auth/logout", headers=h)
        self.assertEqual(self.c.get("/api/me", headers=h).status_code, 401)


class CourseTest(Base):
    def test_trial_sees_everything(self):
        self.seed_course()
        h = self.login()
        s = self.c.get("/api/course", headers=h).json["phases"][0]["sessions"]
        self.assertFalse(s[1]["locked"])
        self.assertEqual(s[1]["lessons"][0]["body"], "متن پولی")
        self.assertEqual(s[1]["exercise"], {"type": "court"})

    def test_expired_locks_paid_but_not_free(self):
        self.seed_course()
        h = self.login()
        self.expire_trial()
        s = self.c.get("/api/course", headers=h).json["phases"][0]["sessions"]
        self.assertFalse(s[0]["locked"])
        self.assertTrue(s[1]["locked"])
        self.assertNotIn("body", s[1]["lessons"][0])
        self.assertEqual(self.c.get("/api/lessons/p1-s01-l1/audio-url", headers=h).status_code, 402)
        self.assertEqual(self.c.get("/api/lessons/d1-l1/audio-url", headers=h).status_code, 200)

    def test_audio_url_and_range(self):
        self.seed_course()
        h = self.login()
        url = self.c.get("/api/lessons/p1-s01-l1/audio-url", headers=h).json["url"]
        r = self.c.get(url, headers={"Range": "bytes=0-9"})
        self.assertEqual(r.status_code, 206)
        self.assertEqual(r.data, b"abcdefghij")
        self.assertEqual(self.c.get("/media/a/forged").status_code, 403)


class PaymentTest(Base):
    def _start(self, h):
        with mock.patch("app.zarinpal.request_payment", return_value=("A123", "https://pay/A123")):
            r = self.c.post("/api/pay/start", json={"plan": "m1"}, headers=h)
        self.assertEqual(r.json["pay_url"], "https://pay/A123")

    def test_paid_extends_after_trial(self):
        h = self.login()
        trial_end = self.c.get("/api/me", headers=h).json["access"]["trial_ends_at"]
        self._start(h)
        with mock.patch("app.zarinpal.verify_payment", return_value=(True, "REF1")) as v:
            r = self.c.get("/api/pay/callback/1?Authority=A123&Status=OK")
            self.c.get("/api/pay/callback/1?Authority=A123&Status=OK")  # double callback
        self.assertIn("result=ok", r.headers["Location"])
        self.assertEqual(v.call_count, 1)
        acc = self.c.get("/api/me", headers=h).json["access"]
        self.assertEqual(acc["state"], "subscribed")
        self.assertEqual(acc["access_until"], trial_end + 30 * 86400)  # trial days are not lost

    def test_cancel_and_forged_authority(self):
        h = self.login()
        self._start(h)
        r = self.c.get("/api/pay/callback/1?Authority=OTHER&Status=OK")
        self.assertIn("result=error", r.headers["Location"])
        r = self.c.get("/api/pay/callback/1?Authority=A123&Status=NOK")
        self.assertIn("result=cancel", r.headers["Location"])
        self.assertEqual(self.c.get("/api/me", headers=h).json["access"]["state"], "trial")

    def test_failed_verify(self):
        h = self.login()
        self._start(h)
        with mock.patch("app.zarinpal.verify_payment", return_value=(False, None)):
            r = self.c.get("/api/pay/callback/1?Authority=A123&Status=OK")
        self.assertIn("result=error", r.headers["Location"])


class AdminTest(Base):
    def setUp(self):
        super().setUp()
        conn = self.db()
        conn.execute("INSERT INTO admins(username,password_hash,role) VALUES ('boss',?,'owner')",
                     (generate_password_hash("correct-horse"),))
        conn.execute("INSERT INTO admins(username,password_hash,role) VALUES ('ed',?,'editor')",
                     (generate_password_hash("correct-horse"),))
        conn.commit()

    def csrf(self):
        html = self.c.get("/admin/login").get_data(as_text=True)
        return re.search(r'name="csrf" value="([^"]+)"', html).group(1)

    def admin_login(self, user="boss", pw="correct-horse"):
        return self.c.post("/admin/login", data={"username": user, "password": pw, "csrf": self.csrf()})

    def test_requires_login(self):
        r = self.c.get("/admin/")
        self.assertEqual(r.status_code, 302)

    def test_csrf_required(self):
        r = self.c.post("/admin/login", data={"username": "boss", "password": "correct-horse"})
        self.assertEqual(r.status_code, 400)

    def test_lockout(self):
        for _ in range(10):
            self.admin_login(pw="wrong")
        self.assertEqual(self.admin_login().status_code, 429)

    def test_grant_days_and_pages(self):
        user_headers = self.login()
        self.expire_trial()
        self.assertEqual(self.admin_login().status_code, 302)
        for path in ["/admin/", "/admin/users", "/admin/users/1", "/admin/payments", "/admin/plans",
                     "/admin/course", "/admin/audit"]:
            self.assertEqual(self.c.get(path).status_code, 200, path)
        tok = self.csrf()
        self.c.post("/admin/users/1/grant", data={"days": "15", "note": "هدیه", "csrf": tok})
        acc = self.c.get("/api/me", headers=user_headers).json["access"]
        self.assertEqual(acc["state"], "subscribed")
        self.assertEqual(acc["days_left"], 15)

    def test_editor_cannot_see_subscribers(self):
        self.admin_login("ed")
        self.assertEqual(self.c.get("/admin/users").status_code, 403)
        self.assertEqual(self.c.get("/admin/course").status_code, 200)

    def test_content_upload_and_publish(self):
        self.admin_login()
        tok = self.csrf()
        self.c.post("/admin/course/phase", data={"code": "p1", "title": "فاز اول", "csrf": tok})
        self.c.post("/admin/course/session/new/1", data={"code": "p1-s01", "title": "دادگاه", "published": "1",
                                                         "exercise_json": '{"type":"court"}', "csrf": tok})
        from io import BytesIO
        r = self.c.post("/admin/course/lesson/new/1", content_type="multipart/form-data",
                        data={"code": "p1-s01-l1", "title": "درس", "body": "متن", "csrf": tok,
                              "audio": (BytesIO(b"x" * 50), "a.m4a")})
        self.assertEqual(r.status_code, 302)
        self.c.post("/admin/course/phase", data={"id": "1", "title": "فاز اول", "published": "1", "csrf": tok})
        self.c.post("/admin/course/publish", data={"csrf": tok})
        h = self.login()
        course = self.c.get("/api/course", headers=h).json
        self.assertEqual(course["version"], 1)
        self.assertTrue(course["phases"][0]["sessions"][0]["lessons"][0]["has_audio"])
        bad = self.c.post("/admin/course/session/new/1", data={"code": "x", "title": "y", "exercise_json": "{bad",
                                                               "csrf": tok})
        self.assertEqual(bad.status_code, 400)


class ContentTest(Base):
    def test_load_day_one(self):
        import importlib.util, json
        spec = importlib.util.spec_from_file_location("lc", Path(__file__).parent.parent / "scripts" / "load_content.py")
        lc = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(lc)
        doc = json.loads((Path(__file__).parent.parent / "content" / "p1-s01.json").read_text(encoding="utf-8"))
        conn = self.db()
        lc.load(conn, doc, publish=True)
        conn.execute("UPDATE lessons SET audio_file='x.m4a' WHERE code='p1-s01-l1'")
        conn.commit()
        lc.load(conn, doc, publish=True)  # a second run updates in place and keeps the audio
        h = self.login()
        s = self.c.get("/api/course", headers=h).json["phases"][0]["sessions"]
        self.assertEqual([x["code"] for x in s], ["p1-s01"])
        ex = s[0]["exercise"]
        self.assertEqual(ex["type"], "court")
        self.assertEqual(len(ex["evening"]), 3)
        self.assertIn("p1-s01-l2", ex["cards"])
        self.assertEqual([l["has_audio"] for l in s[0]["lessons"]], [True, False])


if __name__ == "__main__":
    unittest.main()
