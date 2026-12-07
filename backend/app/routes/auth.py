from flask import Blueprint, g

from ..services import auth_service
from ..utils import auth_required, make_token, ok, payload

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@bp.post("/register")
def register():
    user = auth_service.register(payload())
    return ok({"user": user.to_dict(), "token": make_token(user)}, 201)


@bp.post("/login")
def login():
    user = auth_service.login(payload())
    return ok({"user": user.to_dict(), "token": make_token(user)})


@bp.post("/logout")
@auth_required()
def logout():
    return ok({"message": "تم تسجيل الخروج"})


@bp.get("/me")
@auth_required()
def me():
    return ok(g.user.to_dict())


@bp.put("/me")
@auth_required()
def update_me():
    return ok(auth_service.update_profile(g.user, payload()).to_dict())


@bp.post("/forgot-password")
def forgot():
    auth_service.forgot_password(payload().get("email"))
    return ok({"message": "إن كان البريد مسجلًا فقد أرسلنا رابط الاستعادة"})


@bp.post("/reset-password")
def reset():
    d = payload()
    auth_service.reset_password(d.get("token", ""), d.get("password", ""))
    return ok({"message": "تم تغيير كلمة المرور"})
