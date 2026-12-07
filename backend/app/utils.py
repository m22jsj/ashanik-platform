from functools import wraps

from flask import current_app, g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from .extensions import db
from .models import User


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message, self.status = message, status


def payload():
    """بيانات الطلب سواء JSON أو multipart/form-data."""
    if request.is_json:
        return request.get_json(silent=True) or {}
    return request.form.to_dict()


def require(data, *fields):
    missing = [f for f in fields if not str(data.get(f, "")).strip()]
    if missing:
        raise ApiError("حقول مطلوبة: " + "، ".join(missing), 422)


def to_bool(v, default=False):
    if v is None or v == "":
        return default
    return str(v).lower() in ("1", "true", "yes", "on")


def to_int(v, name="القيمة", default=None):
    if v in (None, ""):
        return default
    try:
        return int(v)
    except (TypeError, ValueError):
        raise ApiError(f"{name} غير صالحة", 422)


def to_decimal(v, name="القيمة", default=None, minimum=0):
    from decimal import Decimal, InvalidOperation
    if v in (None, ""):
        return default
    try:
        d = Decimal(str(v))
    except InvalidOperation:
        raise ApiError(f"{name} غير صالحة", 422)
    if d < minimum:
        raise ApiError(f"{name} غير صالحة", 422)
    return d


def paginate(query, per_page=12):
    page = max(request.args.get("page", 1, type=int), 1)
    per_page = min(request.args.get("per_page", per_page, type=int), 60)
    total = query.order_by(None).count()
    items = query.limit(per_page).offset((page - 1) * per_page).all()
    return items, {"page": page, "per_page": per_page, "total": total, "pages": max((total + per_page - 1) // per_page, 1)}


def _serializer(salt="ashanik-auth"):
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt=salt)


def make_token(user):
    return _serializer().dumps({"uid": user.id})


def make_reset_token(user):
    return _serializer("ashanik-reset").dumps({"uid": user.id, "h": user.password_hash[-12:]})


def read_reset_token(token):
    try:
        data = _serializer("ashanik-reset").loads(token, max_age=current_app.config["RESET_TOKEN_MAX_AGE"])
    except (BadSignature, SignatureExpired):
        raise ApiError("رابط الاستعادة غير صالح أو منتهي", 400)
    user = db.session.get(User, data["uid"])
    if not user or user.password_hash[-12:] != data["h"]:
        raise ApiError("رابط الاستعادة غير صالح أو مستخدم من قبل", 400)
    return user


def _user_from_request():
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None
    try:
        data = _serializer().loads(header[7:], max_age=current_app.config["TOKEN_MAX_AGE"])
    except (BadSignature, SignatureExpired):
        return None
    user = db.session.get(User, data["uid"])
    return user if user and user.is_active else None


def current_user_optional():
    return _user_from_request()


def auth_required(*roles):
    """@auth_required('owner','admin') — يتحقق من تسجيل الدخول والصلاحية."""
    def deco(fn):
        @wraps(fn)
        def wrapper(*a, **kw):
            user = _user_from_request()
            if not user:
                raise ApiError("يجب تسجيل الدخول", 401)
            if roles and user.role not in roles:
                raise ApiError("لا تملكين صلاحية لهذا الإجراء", 403)
            g.user = user
            return fn(*a, **kw)
        return wrapper
    return deco


def ok(data=None, status=200, **extra):
    body = {"data": data}
    body.update(extra)
    return jsonify(body), status
