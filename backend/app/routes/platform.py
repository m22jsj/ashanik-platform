from flask import Blueprint, current_app, g, request

from ..extensions import db
from ..models import Category, District, Notification, Offer, Project
from ..services import home_service, notification_service, product_service, project_service, settings_service
from ..utils import auth_required, ok, paginate, payload

bp = Blueprint("platform", __name__, url_prefix="/api")


@bp.get("/districts")
def districts():
    return ok([d.to_dict() for d in District.query.order_by(District.id).all()])


@bp.get("/categories")
def categories():
    cats = Category.query.filter_by(is_active=True).order_by(Category.id).all()
    return ok([home_service.category_dict(c) for c in cats])


@bp.get("/home")
def home():
    return ok(home_service.build())


@bp.get("/currencies")
def currencies():
    return ok({"rates": settings_service.rates(), "labels": current_app.config["CURRENCY_LABELS"], "base": "USD"})


@bp.get("/offers")
def offers():
    rows = (Offer.query.outerjoin(Project).filter(Offer.is_active.is_(True))
            .filter((Offer.project_id.is_(None)) | (Project.status == "approved"))
            .order_by(Offer.sort_order, Offer.id.desc()).all())
    return ok([o.to_dict() for o in rows])


@bp.get("/search")
def search():
    q = (request.args.get("q") or "").strip()
    if len(q) < 2:
        return ok({"projects": [], "products": []})
    args = request.args
    return ok({"projects": [p.to_dict() for p in project_service.list_public(args).limit(6).all()],
               "products": [p.to_dict(with_project=True) for p in product_service.list_public(args).limit(6).all()]})


@bp.get("/notifications")
@auth_required()
def notifications():
    rows = Notification.query.filter_by(user_id=g.user.id).order_by(Notification.id.desc()).limit(30).all()
    unread = Notification.query.filter_by(user_id=g.user.id, is_read=False).count()
    return ok([n.to_dict() for n in rows], unread=unread)


@bp.post("/notifications/read")
@auth_required()
def read_notifications():
    notification_service.mark_read(g.user, payload().get("id"))
    return ok({"ok": True})
