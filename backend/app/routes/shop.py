"""السلة والطلبات (الزبونة) + إدارة الطلبات والكوبونات والعروض والإحصاءات (صاحبة المشروع)."""
from flask import Blueprint, g, request

from ..extensions import db
from ..models import Coupon, Offer, Order, Project
from ..services import cart_service, coupon_service, offer_service, order_service, project_service, stats_service
from ..utils import ApiError, auth_required, ok, paginate, payload, require

bp = Blueprint("shop", __name__, url_prefix="/api")


# ---- السلة ----
@bp.get("/cart")
@auth_required()
def get_cart():
    return ok(cart_service.view(g.user))


@bp.post("/cart")
@auth_required()
def add_to_cart():
    d = payload()
    cart_service.add(g.user, d.get("product_id"), d.get("quantity", 1))
    return ok(cart_service.view(g.user), 201)


@bp.put("/cart/<int:item_id>")
@auth_required()
def update_cart(item_id):
    cart_service.set_quantity(g.user, item_id, payload().get("quantity"))
    return ok(cart_service.view(g.user))


@bp.delete("/cart/<int:item_id>")
@auth_required()
def remove_from_cart(item_id):
    cart_service.remove(g.user, item_id)
    return ok(cart_service.view(g.user))


# ---- الطلبات (الزبونة) ----
@bp.post("/orders/checkout")
@auth_required()
def checkout():
    orders = order_service.checkout(g.user, payload())
    return ok([o.to_dict() for o in orders], 201)


@bp.get("/orders")
@auth_required()
def my_orders():
    q = Order.query.filter_by(customer_id=g.user.id).order_by(Order.id.desc())
    rows, meta = paginate(q, 10)
    return ok([o.to_dict() for o in rows], meta=meta)


@bp.post("/orders/<int:oid>/status")
@auth_required()
def order_status(oid):
    o = db.session.get(Order, oid)
    if not o:
        raise ApiError("الطلب غير موجود", 404)
    d = payload()
    require(d, "status")
    return ok(order_service.change_status(o, g.user, d["status"], d.get("note")).to_dict(seller_view=True))


@bp.post("/coupons/check")
@auth_required()
def check_coupon():
    d = payload()
    require(d, "code", "project_id", "subtotal")
    from decimal import Decimal
    project = project_service.get_visible(int(d["project_id"]), g.user)
    coupon, amount = coupon_service.compute(d["code"], project, Decimal(str(d["subtotal"])))
    return ok({"code": coupon.code, "discount": float(amount)})


# ---- لوحة صاحبة المشروع ----
def _my_project_ids():
    return [p.id for p in Project.query.filter_by(owner_id=g.user.id).all()]


@bp.get("/seller/orders")
@auth_required("owner", "admin")
def seller_orders():
    q = Order.query.filter(Order.project_id.in_(_my_project_ids() or [0]))
    if request.args.get("status"):
        q = q.filter(Order.status == request.args["status"])
    rows, meta = paginate(q.order_by(Order.id.desc()), 15)
    return ok([o.to_dict(seller_view=True) for o in rows], meta=meta)


@bp.post("/seller/orders/<int:oid>/payment")
@auth_required("owner", "admin")
def seller_payment(oid):
    o = db.session.get(Order, oid)
    if not o:
        raise ApiError("الطلب غير موجود", 404)
    project_service.get_owned(o.project_id, g.user)
    return ok(order_service.set_payment(o, payload().get("payment_status")).to_dict(seller_view=True))


@bp.get("/seller/stats")
@auth_required("owner", "admin")
def seller_stats():
    return ok(stats_service.seller(g.user))


@bp.get("/seller/coupons")
@auth_required("owner", "admin")
def seller_coupons():
    rows = Coupon.query.filter(Coupon.project_id.in_(_my_project_ids() or [0])).order_by(Coupon.id.desc()).all()
    return ok([c.to_dict() for c in rows])


@bp.post("/seller/coupons")
@auth_required("owner", "admin")
def seller_add_coupon():
    d = payload()
    require(d, "project_id")
    project_service.get_owned(int(d["project_id"]), g.user)
    return ok(coupon_service.save(d, int(d["project_id"])).to_dict(), 201)


@bp.delete("/seller/coupons/<int:cid>")
@auth_required("owner", "admin")
def seller_del_coupon(cid):
    c = db.session.get(Coupon, cid)
    if not c or not c.project_id:
        raise ApiError("الكوبون غير موجود", 404)
    project_service.get_owned(c.project_id, g.user)
    db.session.delete(c)
    db.session.commit()
    return ok({"deleted": cid})


@bp.get("/seller/offers")
@auth_required("owner", "admin")
def seller_offers():
    rows = Offer.query.filter(Offer.project_id.in_(_my_project_ids() or [0])).order_by(Offer.id.desc()).all()
    return ok([o.to_dict() for o in rows])


@bp.post("/seller/offers")
@auth_required("owner", "admin")
def seller_add_offer():
    d = payload()
    require(d, "project_id")
    project_service.get_owned(int(d["project_id"]), g.user)
    return ok(offer_service.save(int(d["project_id"]), d, request.files.get("image")).to_dict(), 201)


@bp.delete("/seller/offers/<int:oid>")
@auth_required("owner", "admin")
def seller_del_offer(oid):
    o = db.session.get(Offer, oid)
    if not o or not o.project_id:
        raise ApiError("العرض غير موجود", 404)
    project_service.get_owned(o.project_id, g.user)
    offer_service.delete(o)
    return ok({"deleted": oid})
