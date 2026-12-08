from flask import Flask, send_from_directory

from .config import Config
from . import db


def create_app(**overrides) -> Flask:
    cfg = Config(**overrides)
    if not cfg.SECRET_KEY:
        raise RuntimeError("SECRET_KEY is not set (see .env.example)")
    app = Flask(__name__, static_folder=None)
    app.config.from_object(cfg)
    app.config.update(SESSION_COOKIE_SECURE=not cfg.TESTING, SESSION_COOKIE_HTTPONLY=True,
                      SESSION_COOKIE_SAMESITE="Lax")
    cfg.AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    db.init_db(cfg.DATABASE)
    app.teardown_appcontext(db.close_db)

    from . import admin, api, media
    app.register_blueprint(api.bp)
    app.register_blueprint(media.bp)
    app.register_blueprint(admin.bp)

    @app.get("/healthz")
    def healthz():
        return {"ok": True}

    # The user app: the built PWA. Unknown paths fall back to index.html.
    @app.get("/", defaults={"path": "index.html"})
    @app.get("/<path:path>")
    def web(path):
        web_dir = app.config["WEB_DIR"]
        if (web_dir / path).is_file():
            resp = send_from_directory(web_dir, path)
            if path in ("index.html", "sw.js"):
                resp.headers["Cache-Control"] = "no-cache"
            return resp
        if (web_dir / "index.html").is_file():
            return send_from_directory(web_dir, "index.html")
        return "App build not uploaded yet.", 404

    @app.after_request
    def security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "same-origin")
        resp.headers.setdefault("X-Frame-Options", "DENY")
        return resp

    return app
