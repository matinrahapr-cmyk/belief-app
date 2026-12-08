"""Create or reset a panel login:  python scripts/create_admin.py <username> [owner|editor|support]"""
import getpass
import sys

import _env  # noqa: F401
from werkzeug.security import generate_password_hash

from app.config import Config
from app.db import connect, init_db

if len(sys.argv) < 2:
    sys.exit(__doc__)
user, role = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "owner")
if role not in ("owner", "editor", "support"):
    sys.exit("role must be owner, editor or support")
pw = getpass.getpass("Password: ")
if len(pw) < 10 or pw != getpass.getpass("Again: "):
    sys.exit("Passwords differ or are shorter than 10 characters.")
cfg = Config()
init_db(cfg.DATABASE)
conn = connect(cfg.DATABASE)
conn.execute("INSERT INTO admins(username,password_hash,role) VALUES (?,?,?) ON CONFLICT(username) DO UPDATE"
             " SET password_hash=excluded.password_hash, role=excluded.role",
             (user, generate_password_hash(pw), role))
conn.commit()
print(f"Saved admin {user} ({role}).")
