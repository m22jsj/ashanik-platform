"""بيانات الصفحة الرئيسية: البانر، التصنيفات بالصور، وأقسام العروض."""
from ..extensions import db
from ..models import Category, Offer, Product, Project


def _approved():
    return Product.query.join(Project).filter(Project.status == "approved", Product.is_active.is_(True))


def category_dict(cat):
    """صورة التصنيف: المرفوعة، وإلا صورة أحدث/أكثر منتجاته مبيعًا، وإلا صورة أحد متاجره."""
    d = cat.to_dict()
    if not cat.image:
        p = (_approved().filter(Product.image.isnot(None),
                                db.or_(Product.category_id == cat.id,
                                       db.and_(Product.category_id.is_(None), Project.category_id == cat.id)))
             .order_by(Product.sales_count.desc(), Product.id.desc()).first())
        if p:
            d["image"] = p.image
        else:
            s = Project.query.filter(Project.status == "approved", Project.category_id == cat.id,
                                     Project.image.isnot(None)).first()
            d["image"] = s.image if s else None
    return d


def _pd(q, n=10):
    return [p.to_dict(with_project=True) for p in q.limit(n).all()]


def build():
    offers = (Offer.query.outerjoin(Project).filter(Offer.is_active.is_(True))
              .filter((Offer.project_id.is_(None)) | (Project.status == "approved"))
              .order_by(Offer.sort_order, Offer.id.desc()).limit(8).all())
    disc = ((Product.compare_at_price - Product.price) / Product.compare_at_price)
    free = db.or_(Project.shipping_fee == 0, Project.free_shipping_over.isnot(None))
    return {
        "offers": [o.to_dict() for o in offers],
        "categories": [category_dict(c) for c in Category.query.filter_by(is_active=True).order_by(Category.id).all()],
        "deals": _pd(_approved().filter(Product.compare_at_price.isnot(None)).order_by(disc.desc())),
        "trending": _pd(_approved().order_by(Product.sales_count.desc(), Product.rating_avg.desc(), Product.id.desc())),
        "brands": _pd(_approved().filter(Project.is_featured.is_(True)).order_by(Product.id.desc())),
        "free_shipping": _pd(_approved().filter(free).order_by((Project.shipping_fee == 0).desc(), Product.id.desc())),
        "fast_shipping": _pd(_approved().filter(Project.fast_shipping_fee.isnot(None)).order_by(Product.id.desc())),
        "newest": _pd(_approved().order_by(Product.id.desc())),
    }
