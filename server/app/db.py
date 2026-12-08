import sqlite3
import time
from pathlib import Path

from flask import current_app, g

SCHEMA = Path(__file__).with_name("schema.sql")


def now() -> int:
    return int(time.time())


def connect(path) -> sqlite3.Connection:
    conn = sqlite3.connect(str(path), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 15000")
    return conn


def get_db() -> sqlite3.Connection:
    if "db" not in g:
        g.db = connect(current_app.config["DATABASE"])
    return g.db


def close_db(_exc=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db(path):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    conn = connect(path)
    conn.execute("PRAGMA journal_mode = WAL")
    conn.executescript(SCHEMA.read_text(encoding="utf-8"))
    if conn.execute("SELECT COUNT(*) FROM plans").fetchone()[0] == 0:
        # Placeholder prices; change them in the admin panel.
        conn.executemany(
            "INSERT INTO plans(code,title,days,price_rial,sort) VALUES (?,?,?,?,?)",
            [("m1", "یک‌ماهه", 30, 2_000_000, 1),
             ("m3", "سه‌ماهه", 90, 5_000_000, 2),
             ("y1", "سالانه", 365, 15_000_000, 3)],
        )
    conn.commit()
    conn.close()


def audit(admin: str, action: str, detail: str = ""):
    db = get_db()
    db.execute("INSERT INTO audit_log(admin,action,detail,at) VALUES (?,?,?,?)",
               (admin, action, detail, now()))
