from flask import Blueprint, g, request

from ..extensions import db
from ..models import ROLES, Category, District, Coupon, Offer, Order, Project, User
from ..services import coupon_service, offer_service, upload_service, project_service, settings_service, stats_service
from ..utils import ApiError, auth_required, ok, paginate, payload, require, to_bool

bp = Blueprint("admin", __name__, url_prefix="/api/admin")


def _get(model, oid, msg):
    obj = db.session.get(model, oid)
    if not obj:
        raise ApiError(msg, 404)
    return obj


@bp.get("/stats")
@auth_required("admin")
def stats():
    return ok(stats_service.admin())


# ---- المشاريع ----
@bp.get("/projects")
@auth_required("admin")
def projects():
    q = Project.query
    if request.args.get("status"):
        q = q.filter(Project.status == request.args["status"])
    rows, meta = paginate(q.order_by(Project.created_at.desc()), 20)
    return ok([p.to_dict(with_owner=True, full=True) for p in rows], meta=meta)


@bp.post("/projects/<int:pid>/review")
@auth_required("admin")
def review(pid):
    d = payload()
    require(d, "status")
    p = _get(Project, pid, "المشروع غير موجود")
    return ok(project_service.review(p, g.user, d["status"], d.get("note")).to_dict(with_owner=True))


@bp.post("/projects/<int:pid>/feature")
@auth_required("admin")
def feature(pid):
    p = _get(Project, pid, "المشروع غير موجود")
    p.is_featured = to_bool(payload().get("is_featured"))
    db.session.commit()
    return ok(p.to_dict())


# ---- المستخدمات ----
@bp.get("/users")
@auth_required("admin")
def users():
    q = User.query
    if request.args.get("q"):
        like = f"%{request.args['q']}%"
        q = q.filter(db.or_(User.name.like(like), User.email.like(like)))
    rows, meta = paginate(q.order_by(User.created_at.desc()), 20)
    return ok([u.to_dict() for u in rows], meta=meta)


@bp.put("/users/<int:uid>")
@auth_required("admin")
def update_user(uid):
    u = _get(User, uid, "المستخدمة غير موجودة")
    d = payload()
    if "role" in d:
        if d["role"] not in ROLES:
            raise ApiError("صلاحية غير صالحة", 422)
        if u.id == g.user.id and d["role"] != "admin":
            raise ApiError("لا يمكنك تخفيض صلاحية حسابك", 422)
        u.role = d["role"]
    if "is_active" in d:
        if u.id == g.user.id:
            raise ApiError("لا يمكنك إيقاف حسابك", 422)
        u.is_active = to_bool(d["is_active"])
    db.session.commit()
    return ok(u.to_dict())


# ---- الطلبات ----
@bp.get("/orders")
@auth_required("admin")
def orders():
    q = Order.query
    if request.args.get("status"):
        q = q.filter(Order.status == request.args["status"])
    rows, meta = paginate(q.order_by(Order.id.desc()), 20)
    return ok([o.to_dict(seller_view=True) for o in rows], meta=meta)


# ---- التصنيفات ----
@bp.get("/categories")
@auth_required("admin")
def categories():
    return ok([c.to_dict() for c in Category.query.order_by(Category.id).all()])


@bp.post("/categories")
@auth_required("admin")
def add_category():
    d = payload()
    require(d, "name")
    if Category.query.filter_by(name=d["name"].strip()).first():
        raise ApiError("التصنيف موجود", 409)
    c = Category(name=d["name"].strip(), icon=(d.get("icon") or "")[:8] or None,
                 image=upload_service.save_image(request.files.get("image")))
    db.session.add(c)
    db.session.commit()
    return ok(c.to_dict(), 201)


@bp.put("/categories/<int:cid>")
@auth_required("admin")
def edit_category(cid):
    c = _get(Category, cid, "التصنيف غير موجود")
    d = payload()
    if d.get("name"):
        c.name = d["name"].strip()
    if "icon" in d:
        c.icon = (d["icon"] or "")[:8] or None
    if "is_active" in d:
        c.is_active = to_bool(d["is_active"])
    new_img = upload_service.save_image(request.files.get("image"))
    if new_img:
        upload_service.delete_image(c.image)
        c.image = new_img
    db.session.commit()
    return ok(c.to_dict())


# ---- المديريات ----
@bp.post("/districts")
@auth_required("admin")
def add_district():
    d = payload()
    require(d, "name")
    if District.query.filter_by(name=d["name"].strip()).first():
        raise ApiError("المديرية موجودة", 409)
    x = District(name=d["name"].strip())
    db.session.add(x)
    db.session.commit()
    return ok(x.to_dict(), 201)


@bp.delete("/districts/<int:did>")
@auth_required("admin")
def delete_district(did):
    x = _get(District, did, "المديرية غير موجودة")
    if Project.query.filter_by(district_id=did).first():
        raise ApiError("لا يمكن حذف مديرية عليها متاجر", 409)
    db.session.delete(x)
    db.session.commit()
    return ok({"deleted": did})


# ---- العروض والكوبونات العامة ----
@bp.get("/offers")
@auth_required("admin")
def offers():
    return ok([o.to_dict() for o in Offer.query.order_by(Offer.id.desc()).all()])


@bp.post("/offers")
@auth_required("admin")
def add_offer():
    d = payload()
    pid = int(d["project_id"]) if d.get("project_id") else None
    return ok(offer_service.save(pid, d, request.files.get("image")).to_dict(), 201)


@bp.delete("/offers/<int:oid>")
@auth_required("admin")
def delete_offer(oid):
    offer_service.delete(_get(Offer, oid, "العرض غير موجود"))
    return ok({"deleted": oid})


@bp.get("/coupons")
@auth_required("admin")
def coupons():
    return ok([c.to_dict() for c in Coupon.query.order_by(Coupon.id.desc()).all()])


@bp.post("/coupons")
@auth_required("admin")
def add_coupon():
    return ok(coupon_service.save(payload(), None).to_dict(), 201)


@bp.delete("/coupons/<int:cid>")
@auth_required("admin")
def delete_coupon(cid):
    db.session.delete(_get(Coupon, cid, "الكوبون غير موجود"))
    db.session.commit()
    return ok({"deleted": cid})


# ---- إعدادات المنصة ----
@bp.get("/settings")
@auth_required("admin")
def get_settings():
    return ok({"rates": settings_service.rates(), "commission": settings_service.commission_percent()})


@bp.put("/settings")
@auth_required("admin")
def put_settings():
    d = request.get_json(silent=True) or {}
    if "commission" in d:
        try:
            c = float(d["commission"])
        except (TypeError, ValueError):
            raise ApiError("نسبة العمولة غير صالحة", 422)
        if not 0 <= c <= 50:
            raise ApiError("العمولة بين 0 و50%", 422)
        settings_service.put("commission", c)
    if "rates" in d:
        rates = {k: float(v) for k, v in d["rates"].items() if float(v) > 0}
        settings_service.put("rates", rates)
    return ok({"rates": settings_service.rates(), "commission": settings_service.commission_percent()})
