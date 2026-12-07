import os

from flask import Flask, jsonify, send_from_directory
from werkzeug.exceptions import HTTPException, RequestEntityTooLarge

from config import Config

from .extensions import cors, db
from .utils import ApiError


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    db.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    from .routes import admin, auth, platform, products, projects, shop
    for module in (auth, platform, projects, products, shop, admin):
        app.register_blueprint(module.bp)

    @app.get("/uploads/<path:filename>")
    def uploads(filename):
        from .models import FileBlob
        from flask import Response
        name = os.path.basename(filename)
        blob = db.session.get(FileBlob, name)
        if blob:
            resp = Response(blob.data, mimetype=blob.mimetype)
        else:
            resp = send_from_directory(app.config["UPLOAD_FOLDER"], filename)
        resp.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return resp

    @app.errorhandler(ApiError)
    def api_error(e):
        return jsonify({"error": e.message}), e.status

    @app.errorhandler(RequestEntityTooLarge)
    def too_large(_):
        return jsonify({"error": "حجم الملف أكبر من 5MB"}), 413

    @app.after_request
    def security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return resp

    @app.errorhandler(HTTPException)
    def http_error(e):
        return jsonify({"error": e.description}), e.code

    # في الإنتاج: إن وُجد frontend/dist يُقدَّم من نفس الخادم
    dist = os.path.abspath(os.path.join(app.root_path, "..", "..", "frontend", "dist"))
    if os.path.isdir(dist):
        @app.get("/", defaults={"path": ""})
        @app.get("/<path:path>")
        def spa(path):
            if path and os.path.isfile(os.path.join(dist, path)):
                return send_from_directory(dist, path)
            return send_from_directory(dist, "index.html")

    with app.app_context():
        from .services.seed_service import seed
        from .services.upload_service import import_disk_images
        db.create_all()
        import_disk_images()
        seed()

    return app
