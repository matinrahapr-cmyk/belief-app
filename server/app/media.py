from flask import Blueprint, abort, current_app, send_file
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from .db import get_db

bp = Blueprint("media", __name__)


@bp.get("/media/a/<sig>")
def audio(sig):
    s = URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="audio")
    try:
        data = s.loads(sig, max_age=current_app.config["AUDIO_URL_TTL_S"])
    except (BadSignature, SignatureExpired):
        abort(403)
    row = get_db().execute("SELECT audio_file FROM lessons WHERE id=?", (data["l"],)).fetchone()
    if row is None or not row["audio_file"]:
        abort(404)
    path = current_app.config["AUDIO_DIR"] / row["audio_file"]
    if not path.is_file():
        abort(404)
    # conditional=True answers Range requests, so the player can seek.
    resp = send_file(path, mimetype="audio/mp4", conditional=True, max_age=0)
    resp.headers["Cache-Control"] = "private, max-age=21600"
    return resp
