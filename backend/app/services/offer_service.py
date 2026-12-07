from ..extensions import db
from ..models import Offer, Product
from ..utils import ApiError, require, to_int
from . import upload_service

THEMES = ("rose", "plum", "gold", "teal", "dark")


def save(project_id, data, file):
    require(data, "text")
    theme = data.get("theme") or "rose"
    if theme not in THEMES:
        raise ApiError("لون العرض غير صالح", 422)
    product_id = to_int(data.get("product_id"), "المنتج")
    if product_id:
        prod = db.session.get(Product, product_id)
        if not prod or not project_id or prod.project_id != project_id:
            raise ApiError("المنتج لا يتبع هذا المتجر", 422)
    o = Offer(text=data["text"].strip()[:255], subtitle=(data.get("subtitle") or "").strip()[:255] or None,
              badge_text=(data.get("badge_text") or "").strip()[:60] or None, theme=theme,
              project_id=project_id, product_id=product_id or None,
              sort_order=to_int(data.get("sort_order"), "الترتيب", 0), image=upload_service.save_image(file))
    db.session.add(o)
    db.session.commit()
    return o


def delete(offer):
    upload_service.delete_image(offer.image)
    db.session.delete(offer)
    db.session.commit()
