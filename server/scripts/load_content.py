"""Load or update one session from a content file, e.g. content/p1-s01.json.

    python scripts/load_content.py content/p1-s01.json [--publish]

Safe to run again: it updates the session and its lessons by code and never touches uploaded audio.
Summary cards and "more" texts go into the session's exercise JSON under "cards".
"""
import json
import sys

try:
    import _env  # noqa: F401  (sets sys.path and .env when run as a script)
except ImportError:
    pass
from app.config import Config
from app.db import connect, init_db

PHASE_TITLES = {"p1": "دادگاه بیداری", "p2": "قطب‌نمای هویت", "p3": "حرکت به جلو"}


def load(db, doc, publish=False):
    phase = db.execute("SELECT id FROM phases WHERE code=?", (doc["phase"],)).fetchone()
    if phase is None:
        sort = int(doc["phase"].lstrip("p") or 0)
        cur = db.execute("INSERT INTO phases(code,title,sort,published) VALUES (?,?,?,?)",
                         (doc["phase"], PHASE_TITLES.get(doc["phase"], doc["phase"]), sort, int(publish)))
        phase_id = cur.lastrowid
    else:
        phase_id = phase["id"]
    ex = dict(doc.get("exercise") or {})
    ex["cards"] = {l["code"]: {k: l[k] for k in ("card", "more", "minutes") if k in l} for l in doc["lessons"]}
    sort = int(doc["code"].split("-s")[-1]) if "-s" in doc["code"] else 0
    row = db.execute("SELECT id FROM course_sessions WHERE code=?", (doc["code"],)).fetchone()
    vals = (phase_id, doc["title"], sort, int(doc.get("min_hours_after_prev", 24)),
            json.dumps(ex, ensure_ascii=False), int(bool(doc.get("is_free"))))
    if row is None:
        cur = db.execute("INSERT INTO course_sessions(phase_id,title,sort,min_hours_after_prev,exercise_json,is_free,"
                         "published,code) VALUES (?,?,?,?,?,?,?,?)", (*vals, int(publish), doc["code"]))
        sid = cur.lastrowid
    else:
        sid = row["id"]
        db.execute("UPDATE course_sessions SET phase_id=?,title=?,sort=?,min_hours_after_prev=?,exercise_json=?,"
                   "is_free=? WHERE id=?", (*vals, sid))
        if publish:
            db.execute("UPDATE course_sessions SET published=1 WHERE id=?", (sid,))
    for i, l in enumerate(doc["lessons"]):
        old = db.execute("SELECT id, audio_file FROM lessons WHERE code=?", (l["code"],)).fetchone()
        if old is None:
            db.execute("INSERT INTO lessons(session_id,code,title,sort,body,duration_sec) VALUES (?,?,?,?,?,?)",
                       (sid, l["code"], l["title"], i, l["body"], l.get("minutes", 0) * 60 or None))
        else:
            db.execute("UPDATE lessons SET session_id=?,title=?,sort=?,body=? WHERE id=?",
                       (sid, l["title"], i, l["body"], old["id"]))
    db.execute("INSERT INTO meta(key,value) VALUES ('course_version','1') "
               "ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1")
    db.commit()
    return sid


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        raise SystemExit(__doc__)
    cfg = Config()
    init_db(cfg.DATABASE)
    conn = connect(cfg.DATABASE)
    for path in args:
        with open(path, encoding="utf-8") as f:
            doc = json.load(f)
        load(conn, doc, publish="--publish" in sys.argv)
        print("Loaded", doc["code"], "from", path)
