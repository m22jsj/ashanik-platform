from ..extensions import db
from ..models import CartItem, Product
from ..utils import ApiError, to_int


def _product(pid, user):
    p = db.session.get(Product, pid)
    if not p or not p.is_active or p.project.status != "approved":
        raise ApiError("المنتج غير متاح", 404)
    if p.project.owner_id == user.id:
        raise ApiError("لا يمكنك شراء منتجات مشروعك", 422)
    return p


def view(user):
    items = CartItem.query.filter_by(user_id=user.id).order_by(CartItem.id).all()
    out = []
    for ci in items:
        p = ci.product
        out.append({"id": ci.id, "quantity": ci.quantity, "product": p.to_dict(with_project=True),
                    "available": p.in_stock and (not p.track_stock or p.stock >= ci.quantity)})
    return out


def add(user, product_id, qty):
    p = _product(to_int(product_id, "المنتج"), user)
    qty = to_int(qty, "الكمية", 1)
    if qty < 1:
        raise ApiError("الكمية غير صالحة", 422)
    ci = CartItem.query.filter_by(user_id=user.id, product_id=p.id).first()
    new_qty = (ci.quantity if ci else 0) + qty
    if p.track_stock and new_qty > p.stock:
        raise ApiError(f"المتوفر في المخزون {p.stock} فقط", 422)
    if ci:
        ci.quantity = new_qty
    else:
        db.session.add(CartItem(user_id=user.id, product_id=p.id, quantity=new_qty))
    db.session.commit()


def set_quantity(user, item_id, qty):
    ci = CartItem.query.filter_by(id=item_id, user_id=user.id).first()
    if not ci:
        raise ApiError("العنصر غير موجود", 404)
    qty = to_int(qty, "الكمية", 1)
    if qty < 1:
        raise ApiError("الكمية غير صالحة", 422)
    if ci.product.track_stock and qty > ci.product.stock:
        raise ApiError(f"المتوفر في المخزون {ci.product.stock} فقط", 422)
    ci.quantity = qty
    db.session.commit()


def remove(user, item_id):
    CartItem.query.filter_by(id=item_id, user_id=user.id).delete()
    db.session.commit()
