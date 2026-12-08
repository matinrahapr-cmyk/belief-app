"""Daily cron: back up the database, remind trial users, clean old login codes."""
import logging
import sqlite3
import time

import _env  # noqa: F401
from app import create_app
from app.db import get_db

DAY = 86400
KEEP_BACKUPS = 7


def backup(app):
    src = app.config["DATABASE"]
    dest_dir = app.config["VAR_DIR"] / "backups"
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"app-{time.strftime('%Y%m%d')}.sqlite"
    with sqlite3.connect(str(src)) as s, sqlite3.connect(str(dest)) as d:
        s.backup(d)
    for old in sorted(dest_dir.glob("app-*.sqlite"))[:-KEEP_BACKUPS]:
        old.unlink()


def cleanup():
    db = get_db()
    t = int(time.time())
    db.execute("DELETE FROM otp_codes WHERE created_at<?", (t - 2 * DAY,))
    db.execute("DELETE FROM admin_login_failures WHERE at<?", (t - 2 * DAY,))
    db.execute("DELETE FROM sessions WHERE last_seen_at<?", (t - 180 * DAY,))
    db.commit()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    app = create_app()
    with app.app_context():
        backup(app)
        cleanup()
    print("daily ok")
