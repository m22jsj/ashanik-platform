import time

from flask import current_app, request

from ..extensions import db
from ..models import User
from ..utils import ApiError, make_reset_token, read_reset_token, require
from . import mail_service

_attempts: dict = {}  # throttle بسيط في الذاكرة (لعدة عمليات استخدمي Redis)


def _throttle_key(email):
    return f"{request.remote_addr}|{email}"


def _check_throttle(key):
    cfg = current_app.config
    now = time.time()
    recent = [t for t in _attempts.get(key, []) if now - t < cfg["LOGIN_WINDOW"]]
    _attempts[key] = recent
    if len(recent) >= cfg["LOGIN_MAX_ATTEMPTS"]:
        raise ApiError("محاولات كثيرة. حاولي لاحقًا بعد بضع دقائق.", 429)


def register(data):
    require(data, "name", "email", "password")
    email = data["email"].strip().lower()
    if "@" not in email:
        raise ApiError("البريد الإلكتروني غير صالح", 422)
    if len(data["password"]) < 8:
        raise ApiError("كلمة المرور يجب ألا تقل عن 8 أحرف", 422)
    if User.query.filter_by(email=email).first():
        raise ApiError("البريد الإلكتروني مسجل مسبقًا", 409)
    role = "owner" if data.get("role") == "owner" else "customer"  # لا يمكن التسجيل كمديرة
    user = User(name=data["name"].strip(), email=email, phone=(data.get("phone") or "").strip() or None, role=role)
    user.set_password(data["password"])
    db.session.add(user)
    db.session.commit()
    return user


def login(data):
    require(data, "email", "password")
    email = data["email"].strip().lower()
    key = _throttle_key(email)
    _check_throttle(key)
    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(data["password"]):
        _attempts.setdefault(key, []).append(time.time())
        raise ApiError("البريد أو كلمة المرور غير صحيحة", 401)
    if not user.is_active:
        raise ApiError("الحساب موقوف", 403)
    _attempts.pop(key, None)
    return user


def update_profile(user, data):
    if data.get("name", "").strip():
        user.name = data["name"].strip()
    if "phone" in data:
        user.phone = (data["phone"] or "").strip() or None
    if data.get("new_password"):
        if not user.check_password(data.get("current_password", "")):
            raise ApiError("كلمة المرور الحالية غير صحيحة", 403)
        if len(data["new_password"]) < 8:
            raise ApiError("كلمة المرور الجديدة قصيرة (8 أحرف على الأقل)", 422)
        user.set_password(data["new_password"])
    db.session.commit()
    return user


def forgot_password(email):
    user = User.query.filter_by(email=(email or "").strip().lower()).first()
    if user and user.is_active:
        link = f"{current_app.config['FRONTEND_URL']}/reset-password?token={make_reset_token(user)}"
        mail_service.send(user.email, "استعادة كلمة المرور — عشانك", f"لإعادة تعيين كلمة المرور افتحي الرابط (صالح لساعة):\n{link}")
    # نفس الرد دائمًا حتى لا نكشف وجود الحساب


def reset_password(token, new_password):
    if len(new_password or "") < 8:
        raise ApiError("كلمة المرور يجب ألا تقل عن 8 أحرف", 422)
    user = read_reset_token(token)
    user.set_password(new_password)
    db.session.commit()
