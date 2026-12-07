import secrets
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

from ..extensions import db
from ..models import CartItem, District, Order, OrderItem, Product, Project
from ..utils import ApiError, require
from . import coupon_service, notification_service, settings_service

TRANSITIONS = {"pending": {"confirmed", "cancelled"}, "confirmed": {"preparing", "cancelled"},
               "preparing": {"shipped", "cancelled"}, "shipped": {"delivered"}, "delivered": set(), "cancelled": set()}
STATUS_AR = {"pending": "قيد الانتظار", "confirmed": "تم التأكيد", "preparing": "قيد التجهيز",
             "shipped": "تم الشحن", "delivered": "تم التسليم", "cancelled": "ملغي"}
money = lambda d: Decimal(d).quantize(Decimal("0.01"), ROUND_HALF_UP)


def _norm(s):
    return (s or "").strip().lower()


def _check_shipping(project, district):
    """التوصيل داخل محافظة عدن فقط: إما كل المديريات أو مديرية المتجر وحدها."""
    names = {_norm(d.name): d for d in District.query.all()}
    if _norm(district) not in names:
        raise ApiError("التوصيل متاح داخل مديريات محافظة عدن فقط", 422)
    if project.shipping_scope == "district" and _norm(district) != _norm(project.district.name):
        raise ApiError(f"«{project.name}» توصّل داخل مديرية {project.district.name} فقط", 422)


def checkout(user, data):
    require(data, "ship_name", "ship_phone", "ship_district", "ship_address")
    method = data.get("payment_method", "cod")
    delivery = data.get("delivery_method", "standard")
    if delivery not in ("standard", "express"):
        raise ApiError("طريقة الشحن غير صالحة", 422)
    cart = CartItem.query.filter_by(user_id=user.id).all()
    if not cart:
        raise ApiError("السلة فارغة", 422)
    groups = {}
    for ci in cart:
        groups.setdefault(ci.product.project_id, []).append(ci)

    code = (data.get("coupon") or "").strip()
    coupon_used = False
    pct = Decimal(str(settings_service.commission_percent()))
    orders = []
    for pid, cis in groups.items():
        project = db.session.get(Project, pid)
        if project.status != "approved":
            raise ApiError(f"المتجر «{project.name}» غير متاح حاليًا", 422)
        if project.owner_id == user.id:
            raise ApiError("لا يمكنك شراء منتجات مشروعك", 422)
        if method not in project.payment_methods.split(","):
            raise ApiError(f"«{project.name}» لا تدعم طريقة الدفع المختارة", 422)
        _check_shipping(project, data["ship_district"])
        if delivery == "express" and project.fast_shipping_fee is None:
            raise ApiError(f"«{project.name}» لا توفّر شحنًا سريعًا", 422)

        subtotal, lines = Decimal(0), []
        for ci in cis:
            prod = Product.query.filter_by(id=ci.product_id).with_for_update().one()
            if not prod.in_stock or (prod.track_stock and prod.stock < ci.quantity):
                raise ApiError(f"«{prod.name}» غير متوفر بالكمية المطلوبة", 422)
            subtotal += prod.price * ci.quantity
            lines.append((prod, ci.quantity))

        discount, coupon = Decimal(0), None
        if code:
            try:
                coupon, discount = coupon_service.compute(code, project, subtotal)
                coupon_used = True
            except ApiError:
                if len(groups) == 1:
                    raise  # طلب واحد: أظهر سبب رفض الكود

        net_goods = subtotal - discount
        if delivery == "express":
            shipping = money(project.fast_shipping_fee)  # الشحن السريع مدفوع دائمًا
        elif project.free_shipping_over is not None and net_goods >= project.free_shipping_over:
            shipping = money(0)
        else:
            shipping = money(project.shipping_fee)
        order = Order(number=f"ASH-{datetime.utcnow():%y%m%d}-{secrets.token_hex(3).upper()}",
                      customer_id=user.id, project_id=pid, payment_method=method, delivery_method=delivery, currency=project.currency,
                      subtotal=money(subtotal), discount=money(discount), shipping_fee=shipping,
                      total=money(net_goods + shipping), commission=money(net_goods * pct / 100),
                      coupon_code=coupon.code if coupon else None, notes=data.get("notes"),
                      ship_name=data["ship_name"].strip(), ship_phone=data["ship_phone"].strip(),
                      ship_district=data["ship_district"].strip(),
                      ship_address=data["ship_address"].strip())
        for prod, qty in lines:
            order.items.append(OrderItem(product_id=prod.id, name=prod.name, image=prod.image,
                                         unit_price=prod.price, quantity=qty))
            if prod.track_stock:
                prod.stock -= qty
        if coupon:
            coupon.used_count += 1
        db.session.add(order)
        notification_service.notify(project.owner_id, "طلب جديد" + (" (شحن سريع)" if delivery == "express" else ""), f"{order.number} — {user.name}", "/dashboard/orders")
        orders.append(order)

    if code and not coupon_used:
        raise ApiError("كود الخصم لا ينطبق على أي من المتاجر في سلتك", 422)
    CartItem.query.filter_by(user_id=user.id).delete()
    db.session.commit()
    return orders


def _restore_stock(order):
    for it in order.items:
        if it.product_id:
            prod = db.session.get(Product, it.product_id)
            if prod and prod.track_stock:
                prod.stock += it.quantity


def change_status(order, actor, new_status, note=None):
    is_seller = actor.role == "admin" or order.project.owner_id == actor.id
    is_customer = order.customer_id == actor.id
    if new_status not in TRANSITIONS:
        raise ApiError("حالة غير صالحة", 422)
    if new_status not in TRANSITIONS[order.status]:
        raise ApiError("لا يمكن تغيير حالة الطلب إلى هذه الحالة", 422)
    if not is_seller:
        if not (is_customer and new_status == "cancelled" and order.status == "pending"):
            raise ApiError("لا تملكين صلاحية لهذا الإجراء", 403)
    order.status = new_status
    if note:
        order.tracking_note = note[:255]
    if new_status == "cancelled":
        _restore_stock(order)
        if order.payment_status == "paid":
            order.payment_status = "refunded"
    if new_status == "delivered":
        if order.payment_method == "cod":
            order.payment_status = "paid"
        for it in order.items:
            if it.product_id:
                prod = db.session.get(Product, it.product_id)
                if prod:
                    prod.sales_count += it.quantity
    if is_customer and not is_seller:
        notification_service.notify(order.project.owner_id, "ألغت الزبونة الطلب", order.number, "/dashboard/orders")
    else:
        notification_service.notify(order.customer_id, f"طلبك {order.number}: {STATUS_AR[new_status]}",
                                    note, "/orders")
    db.session.commit()
    return order


def set_payment(order, status):
    if status not in ("unpaid", "paid", "refunded"):
        raise ApiError("حالة دفع غير صالحة", 422)
    order.payment_status = status
    notification_service.notify(order.customer_id, f"تحديث الدفع للطلب {order.number}",
                                {"paid": "تم استلام الدفع", "unpaid": "لم يُستلم الدفع بعد", "refunded": "تم استرجاع المبلغ"}[status], "/orders")
    db.session.commit()
    return order
