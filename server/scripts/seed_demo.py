"""Fill the local dev database with a small demo course and admin user `demo` / `demo-password`.

    python scripts/seed_demo.py
Only for local testing: never run it on the real host.
"""
import os
import sqlite3

import _env  # noqa: F401
from pathlib import Path
from werkzeug.security import generate_password_hash

ROOT = Path(__file__).resolve().parent.parent
os.environ.setdefault("VAR_DIR", str(ROOT / "var-dev"))

from app.config import Config  # noqa: E402
from app.db import connect, init_db  # noqa: E402

cfg = Config()
if "var-dev" not in str(cfg.DATABASE):
    raise SystemExit("Refusing to seed a non-dev database: " + str(cfg.DATABASE))
init_db(cfg.DATABASE)
c = connect(cfg.DATABASE)
try:
    c.execute("INSERT INTO phases(code,title,published,sort) VALUES ('p1','دادگاه بیداری',1,1),"
              "('p2','آزمایشگاه بازسازی',1,2),('p3','حرکت به جلو',1,3)")
except sqlite3.IntegrityError:
    raise SystemExit("Demo data is already there. Delete server/var-dev/ to start over.")
c.execute("INSERT INTO course_sessions(phase_id,code,title,is_free,published,sort,min_hours_after_prev) VALUES"
          " (1,'d1','روز اول: نعمت انسان بودن',1,1,0,0)")
c.execute("""INSERT INTO course_sessions(phase_id,code,title,published,sort,exercise_json,min_hours_after_prev) VALUES
 (1,'p1-s02','معماری باور',1,2,'{"type":"journal","questions":["کدام باور تو مثل یک قانون رفتار می‌کند؟"]}',24),
 (2,'p2-s01','معماری هویت',1,1,'',24),
 (3,'p3-s01','نیازهای اساسی',1,1,'',24)""")
c.execute("INSERT INTO lessons(session_id,code,title,body,sort) VALUES"
          " (1,'d1-l1','این نعمت که انسان به دنیا آمده‌ایم','متن نمونهٔ درس روز اول.',0)")
c.commit()
import json  # noqa: E402
from load_content import load  # noqa: E402
load(c, json.loads((ROOT / "content" / "p1-s01.json").read_text(encoding="utf-8")), publish=True)
c.execute("INSERT INTO meta(key,value) VALUES ('course_version','1') ON CONFLICT(key) DO NOTHING")
c.execute("INSERT INTO admins(username,password_hash,role) VALUES ('demo',?,'owner') ON CONFLICT(username) DO NOTHING",
          (generate_password_hash("demo-password"),))
c.commit()
print("Demo course and admin demo/demo-password created in", cfg.DATABASE)
