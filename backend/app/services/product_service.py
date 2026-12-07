from ..extensions import db
from ..models import Category, Comment, Product, ProductImage, Project, District
from ..utils import ApiError, require, to_bool, to_decimal, to_int
from . import upload_service
from flask import current_app

SORTS = {"newest": Product.created_at.desc(), "price_asc": Product.price.asc(), "price_desc": Product.price.desc(),
         "popular": Product.sales_count.desc(), "rating": Product.rating_avg.desc(),
         "discount": ((Product.compare_at_price - Product.price) / Product.compare_at_price).desc()}


def list_public(args, project_id=None):
    q = Product.query.join(Project).filter(Project.status == "approved", Product.is_active.is_(True))
    project_id = project_id or args.get("project_id", type=int)
    if project_id:
        q = q.filter(Product.project_id == project_id)
    if args.get("q"):
        like = f"%{args['q']}%"
        q = q.filter(db.or_(Product.name.like(like), Product.description.like(like)))
    if args.get("category_id"):
        q = q.filter(db.or_(Product.category_id == args.get("category_id", type=int),
                            db.and_(Product.category_id.is_(None), Project.category_id == args.get("category_id", type=int))))
    if args.get("district_id"):
        q = q.filter(Project.district_id == args.get("district_id", type=int))
    if args.get("min_price"):
        q = q.filter(Product.price >= to_decimal(args["min_price"], "السعر الأدنى"))
    if args.get("max_price"):
        q = q.filter(Product.price <= to_decimal(args["max_price"], "السعر الأعلى"))
    if args.get("free_shipping") == "1":
        q = q.filter(db.or_(Project.shipping_fee == 0, Project.free_shipping_over.isnot(None)))
    if args.get("fast_shipping") == "1":
        q = q.filter(Project.fast_shipping_fee.isnot(None))
    if args.get("deals") == "1":
        q = q.filter(Product.compare_at_price.isnot(None))
    if args.get("in_stock") == "1":
        q = q.filter(db.or_(Product.track_stock.is_(False), Product.stock > 0))
    return q.order_by(SORTS.get(args.get("sort"), SORTS["newest"]), Product.id.desc())


def _fill(product, data, creating=False):
    if creating or data.get("name", "").strip():
        product.name = data["name"].strip()
    if "description" in data:
        product.description = data["description"]
    if "sku" in data:
        product.sku = (data["sku"] or "").strip() or None
    if creating or "price" in data:
        product.price = to_decimal(data.get("price"), "السعر")
        if product.price is None:
            raise ApiError("السعر مطلوب", 422)
    if "compare_at_price" in data:
        cp = to_decimal(data["compare_at_price"], "السعر قبل الخصم", None)
        if cp is not None and cp <= product.price:
            raise ApiError("السعر قبل الخصم يجب أن يكون أكبر من السعر الحالي", 422)
        product.compare_at_price = cp
    if "track_stock" in data:
        product.track_stock = to_bool(data["track_stock"], True)
    if "stock" in data:
        product.stock = to_int(data["stock"], "المخزون", 0)
        if product.stock < 0:
            raise ApiError("المخزون لا يمكن أن يكون سالبًا", 422)
    if "is_active" in data:
        product.is_active = to_bool(data["is_active"], True)
    if "category_id" in data:
        cid = to_int(data["category_id"], "التصنيف")
        if cid and not db.session.get(Category, cid):
            raise ApiError("التصنيف غير موجود", 422)
        product.category_id = cid


def _add_images(product, files):
    files = [f for f in files if f and f.filename]
    if len(product.images) + len(files) > current_app.config["MAX_PRODUCT_IMAGES"]:
        raise ApiError(f"الحد الأقصى {current_app.config['MAX_PRODUCT_IMAGES']} صور للمنتج", 422)
    for f in files:
        name = upload_service.save_image(f)
        product.images.append(ProductImage(filename=name))
    if product.images:
        product.image = product.images[0].filename


def create(project, data, files):
    require(data, "name", "price")
    p = Product(project_id=project.id, track_stock=to_bool(data.get("track_stock"), True), stock=0)
    _fill(p, data, creating=True)
    db.session.add(p)
    _add_images(p, files)
    db.session.commit()
    return p


def update(product, data, files):
    _fill(product, data)
    _add_images(product, files)
    db.session.commit()
    return product


def remove_image(product, image_id):
    im = next((i for i in product.images if i.id == image_id), None)
    if not im:
        raise ApiError("الصورة غير موجودة", 404)
    upload_service.delete_image(im.filename)
    product.images.remove(im)
    product.image = product.images[0].filename if product.images else None
    db.session.commit()


def delete(product):
    from ..models import CartItem, Favorite, Offer, OrderItem
    Offer.query.filter_by(product_id=product.id).update({"product_id": None})
    for im in product.images:
        upload_service.delete_image(im.filename)
    CartItem.query.filter_by(product_id=product.id).delete()
    Favorite.query.filter_by(product_id=product.id).delete()
    OrderItem.query.filter_by(product_id=product.id).update({"product_id": None})  # السجل التاريخي يبقى
    db.session.delete(product)
    db.session.commit()


def refresh_rating(product):
    from sqlalchemy import func
    count, avg = db.session.query(func.count(Comment.id), func.avg(Comment.rating)).filter(
        Comment.product_id == product.id, Comment.rating.isnot(None)).one()
    product.rating_count = count or 0
    product.rating_avg = round(float(avg), 2) if avg else 0


def add_comment(product, user, data):
    from ..models import Order, OrderItem
    require(data, "body")
    rating = to_int(data.get("rating"), "التقييم")
    if rating is not None and not 1 <= rating <= 5:
        raise ApiError("التقييم من 1 إلى 5", 422)
    verified = db.session.query(OrderItem.id).join(Order).filter(
        Order.customer_id == user.id, Order.status == "delivered", OrderItem.product_id == product.id).first() is not None
    c = Comment(product_id=product.id, user_id=user.id, body=data["body"].strip(), rating=rating, verified=verified)
    db.session.add(c)
    db.session.flush()
    refresh_rating(product)
    db.session.commit()
    return c


def delete_comment(comment, user):
    if user.role != "admin" and comment.user_id != user.id:
        raise ApiError("لا تملكين صلاحية حذف هذا التعليق", 403)
    product = comment.product
    db.session.delete(comment)
    db.session.flush()
    refresh_rating(product)
    db.session.commit()
