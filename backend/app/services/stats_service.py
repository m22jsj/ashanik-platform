from datetime import datetime, timedelta

from sqlalchemy import func

from ..extensions import db
from ..models import Comment, Order, Product, Project, User


def seller(user):
    pids = [p.id for p in Project.query.filter_by(owner_id=user.id).all()]
    if not pids:
        return {"orders": 0, "pending": 0, "revenue": {}, "low_stock": [], "top_products": [], "daily": []}
    orders = Order.query.filter(Order.project_id.in_(pids)).all()
    revenue = {}
    for o in orders:
        if o.status == "delivered":
            revenue[o.currency] = round(revenue.get(o.currency, 0) + float(o.total - o.commission), 2)
    since = datetime.utcnow() - timedelta(days=13)
    daily = {}
    for o in orders:
        if o.created_at >= since and o.status != "cancelled":
            daily[o.created_at.date().isoformat()] = daily.get(o.created_at.date().isoformat(), 0) + 1
    days = [(since + timedelta(days=i)).date().isoformat() for i in range(14)]
    low = Product.query.filter(Product.project_id.in_(pids), Product.track_stock.is_(True), Product.stock <= 3,
                               Product.is_active.is_(True)).limit(10).all()
    top = Product.query.filter(Product.project_id.in_(pids)).order_by(Product.sales_count.desc()).limit(5).all()
    return {"orders": len(orders), "pending": sum(1 for o in orders if o.status == "pending"),
            "revenue": revenue, "low_stock": [{"id": p.id, "name": p.name, "stock": p.stock} for p in low],
            "top_products": [{"id": p.id, "name": p.name, "sales": p.sales_count} for p in top],
            "daily": [{"date": d, "orders": daily.get(d, 0)} for d in days]}


def admin():
    gmv = {}
    earned = {}
    for o in Order.query.filter(Order.status != "cancelled").all():
        gmv[o.currency] = round(gmv.get(o.currency, 0) + float(o.total), 2)
        if o.status == "delivered":
            earned[o.currency] = round(earned.get(o.currency, 0) + float(o.commission), 2)
    return {"users": User.query.count(), "owners": User.query.filter_by(role="owner").count(),
            "projects": Project.query.count(), "pending": Project.query.filter_by(status="pending").count(),
            "products": Product.query.count(), "comments": Comment.query.count(), "orders": Order.query.count(),
            "gmv": gmv, "commission": earned}
