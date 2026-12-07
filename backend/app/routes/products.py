from flask import Blueprint, g, request

from ..extensions import db
from ..models import Comment, Favorite, Product
from ..services import product_service, project_service
from ..utils import ApiError, auth_required, current_user_optional, ok, paginate, payload

bp = Blueprint("products", __name__, url_prefix="/api")


def _visible_product(pid):
    prod = db.session.get(Product, pid)
    if not prod:
        raise ApiError("المنتج غير موجود", 404)
    user = current_user_optional()
    project_service.get_visible(prod.project_id, user)
    if not prod.is_active and not (user and (user.role == "admin" or user.id == prod.project.owner_id)):
        raise ApiError("المنتج غير موجود", 404)
    return prod


def _owned_product(pid):
    prod = db.session.get(Product, pid)
    if not prod:
        raise ApiError("المنتج غير موجود", 404)
    project_service.get_owned(prod.project_id, g.user)
    return prod


@bp.get("/products")
def list_products():
    rows, meta = paginate(product_service.list_public(request.args), 12)
    return ok([p.to_dict(with_project=True) for p in rows], meta=meta)


@bp.get("/products/<int:pid>")
def get_product(pid):
    return ok(_visible_product(pid).to_dict(with_project=True, full=True))


@bp.put("/products/<int:pid>")
@auth_required("owner", "admin")
def update_product(pid):
    return ok(product_service.update(_owned_product(pid), payload(), request.files.getlist("images")).to_dict(full=True))


@bp.delete("/products/<int:pid>")
@auth_required("owner", "admin")
def delete_product(pid):
    product_service.delete(_owned_product(pid))
    return ok({"deleted": pid})


@bp.delete("/products/<int:pid>/images/<int:image_id>")
@auth_required("owner", "admin")
def delete_image(pid, image_id):
    prod = _owned_product(pid)
    product_service.remove_image(prod, image_id)
    return ok(prod.to_dict(full=True))


@bp.get("/products/<int:pid>/comments")
def list_comments(pid):
    _visible_product(pid)
    rows = Comment.query.filter_by(product_id=pid).order_by(Comment.created_at.desc()).all()
    return ok([c.to_dict() for c in rows])


@bp.post("/products/<int:pid>/comments")
@auth_required()
def add_comment(pid):
    return ok(product_service.add_comment(_visible_product(pid), g.user, payload()).to_dict(), 201)


@bp.delete("/comments/<int:cid>")
@auth_required()
def delete_comment(cid):
    c = db.session.get(Comment, cid)
    if not c:
        raise ApiError("التعليق غير موجود", 404)
    product_service.delete_comment(c, g.user)
    return ok({"deleted": cid})


# ---- المفضلة ----
@bp.get("/favorites")
@auth_required()
def favorites():
    rows = Favorite.query.filter_by(user_id=g.user.id).order_by(Favorite.id.desc()).all()
    return ok([f.product.to_dict(with_project=True) for f in rows if f.product.is_active])


@bp.get("/favorites/ids")
@auth_required()
def favorite_ids():
    return ok([f.product_id for f in Favorite.query.filter_by(user_id=g.user.id).all()])


@bp.post("/favorites/<int:pid>")
@auth_required()
def toggle_favorite(pid):
    _visible_product(pid)
    fav = Favorite.query.filter_by(user_id=g.user.id, product_id=pid).first()
    if fav:
        db.session.delete(fav)
    else:
        db.session.add(Favorite(user_id=g.user.id, product_id=pid))
    db.session.commit()
    return ok({"favorite": fav is None})
