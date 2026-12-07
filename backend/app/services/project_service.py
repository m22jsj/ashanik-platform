from flask import current_app

from ..extensions import db
from ..models import PAYMENT_METHODS, SHIPPING_SCOPES, Category, District, Project
from ..utils import ApiError, require, to_bool, to_decimal, to_int
from . import notification_service, settings_service, upload_service


def list_public(args):
    q = Project.query.filter(Project.status == "approved")
    if args.get("q"):
        like = f"%{args['q']}%"
        q = q.filter(db.or_(Project.name.like(like), Project.description.like(like)))
    if args.get("district_id"):
        q = q.filter(Project.district_id == args.get("district_id", type=int))
    if args.get("category_id"):
        q = q.filter(Project.category_id == args.get("category_id", type=int))
    if args.get("free_shipping") == "1":
        q = q.filter(db.or_(Project.shipping_fee == 0, Project.free_shipping_over.isnot(None)))
    if args.get("fast_shipping") == "1":
        q = q.filter(Project.fast_shipping_fee.isnot(None))
    if args.get("featured") == "1":
        q = q.filter(Project.is_featured.is_(True))
    return q.order_by(Project.is_featured.desc(), Project.created_at.desc())


def get_visible(pid, user):
    p = db.session.get(Project, pid)
    if not p or (p.status != "approved" and not (user and (user.role == "admin" or user.id == p.owner_id))):
        raise ApiError("المشروع غير موجود", 404)
    return p


def get_owned(pid, user):
    p = db.session.get(Project, pid)
    if not p:
        raise ApiError("المشروع غير موجود", 404)
    if user.role != "admin" and p.owner_id != user.id:
        raise ApiError("لا تملكين صلاحية على هذا المشروع", 403)
    return p


def _apply(project, data):
    if "payment_methods" in data:
        raw = data["payment_methods"]
        methods = raw if isinstance(raw, list) else [m for m in str(raw).split(",") if m]
        if not methods or any(m not in PAYMENT_METHODS for m in methods):
            raise ApiError("طريقة دفع غير صالحة", 422)
        project.payment_methods = ",".join(methods)
    if "bank_details" in data:
        project.bank_details = data["bank_details"] or None
    if "bank_transfer" in project.payment_methods and not project.bank_details:
        raise ApiError("أدخلي بيانات الحساب البنكي لاستقبال التحويلات", 422)
    if "shipping_scope" in data:
        if data["shipping_scope"] not in SHIPPING_SCOPES:
            raise ApiError("نطاق الشحن غير صالح", 422)
        project.shipping_scope = data["shipping_scope"]
    if "shipping_fee" in data:
        project.shipping_fee = to_decimal(data["shipping_fee"], "رسوم الشحن", 0)
    if "fast_shipping_fee" in data:
        project.fast_shipping_fee = to_decimal(data["fast_shipping_fee"], "رسوم الشحن السريع", None)
        hours = to_int(data.get("fast_shipping_hours"), "مدة الشحن السريع", 24) if project.fast_shipping_fee is not None else None
        if hours is not None and not 1 <= hours <= 72:
            raise ApiError("مدة الشحن السريع بين 1 و72 ساعة", 422)
        project.fast_shipping_hours = hours
    if "free_shipping_over" in data:
        project.free_shipping_over = to_decimal(data["free_shipping_over"], "حد الشحن المجاني", None)
    if data.get("currency"):
        if data["currency"] not in settings_service.rates():
            raise ApiError("عملة غير مدعومة", 422)
        project.currency = data["currency"]
    for f in ("whatsapp", "instagram", "website", "address"):
        if f in data:
            setattr(project, f, (data[f] or "").strip() or None)
    if "category_id" in data:
        cid = to_int(data["category_id"], "التصنيف")
        if cid and not db.session.get(Category, cid):
            raise ApiError("التصنيف غير موجود", 422)
        project.category_id = cid


def create(user, data, file):
    require(data, "name", "description", "district_id")
    district = db.session.get(District, to_int(data["district_id"], "المديرية"))
    if not district:
        raise ApiError("المديرية غير صالحة", 422)
    p = Project(owner_id=user.id, district_id=district.id, name=data["name"].strip(), description=data["description"].strip(),
                currency=current_app.config["DEFAULT_CURRENCY"], whatsapp=user.phone, payment_methods="cod",
                shipping_scope="aden", shipping_fee=0,
                status="approved" if user.role == "admin" else "pending")
    _apply(p, data)
    p.image = upload_service.save_image(file)
    db.session.add(p)
    db.session.commit()
    if p.status == "pending":
        from ..models import User
        for admin in User.query.filter_by(role="admin").all():
            notification_service.notify(admin.id, "مشروع جديد بانتظار المراجعة", p.name, "/admin")
        db.session.commit()
    return p


def update(project, data, file):
    changed = False
    for f in ("name", "description"):
        if data.get(f, "").strip() and data[f].strip() != getattr(project, f):
            setattr(project, f, data[f].strip())
            changed = True
    if data.get("district_id"):
        if not db.session.get(District, to_int(data["district_id"], "المديرية")):
            raise ApiError("المديرية غير صالحة", 422)
        project.district_id = int(data["district_id"])
    _apply(project, data)
    new_img = upload_service.save_image(file)
    if new_img:
        upload_service.delete_image(project.image)
        project.image, changed = new_img, True
    if changed and current_app.config["REREVIEW_ON_EDIT"] and project.status == "approved" and project.owner_id:
        from flask import g
        if getattr(g, "user", None) and g.user.role != "admin":
            project.status, project.review_note = "pending", None
    db.session.commit()
    return project


def delete(project):
    from ..models import Order
    if Order.query.filter(Order.project_id == project.id, Order.status.in_(("pending", "confirmed", "preparing", "shipped"))).first():
        raise ApiError("لا يمكن حذف مشروع لديه طلبات قيد التنفيذ", 409)
    upload_service.delete_image(project.image)
    for prod in project.products:
        upload_service.delete_image(prod.image)
        for im in prod.images:
            upload_service.delete_image(im.filename)
    # الطلبات المنتهية تبقى كسجل: نحتفظ بالمشروع إن وُجدت طلبات
    if Order.query.filter_by(project_id=project.id).first():
        project.status = "rejected"
        project.review_note = "تم إيقاف المشروع من صاحبته"
        for prod in project.products:
            prod.is_active = False
        db.session.commit()
        return
    db.session.delete(project)
    db.session.commit()


def review(project, admin, status, note=None):
    if status not in ("approved", "rejected", "pending"):
        raise ApiError("حالة غير صالحة", 422)
    project.status, project.review_note, project.reviewed_by = status, note, admin.id
    label = {"approved": "تم اعتماد مشروعك", "rejected": "تم رفض مشروعك", "pending": "أُعيد مشروعك للمراجعة"}[status]
    notification_service.notify(project.owner_id, label, note or project.name, f"/dashboard")
    db.session.commit()
    return project
