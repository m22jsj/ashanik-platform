from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

from ..extensions import db
from ..models import Coupon
from ..utils import ApiError, require, to_bool, to_decimal, to_int


def compute(code, project, subtotal):
    """يعيد (coupon, discount) أو يرفع ApiError بسبب واضح."""
    c = Coupon.query.filter_by(code=code.strip().upper()).first()
    if not c or not c.is_active:
        raise ApiError("كود الخصم غير صالح", 422)
    if c.project_id and c.project_id != project.id:
        raise ApiError("الكود لا ينطبق على هذا المتجر", 422)
    if c.expires_at and c.expires_at < datetime.utcnow():
        raise ApiError("انتهت صلاحية كود الخصم", 422)
    if c.max_uses is not None and c.used_count >= c.max_uses:
        raise ApiError("تم استنفاد كود الخصم", 422)
    if subtotal < c.min_order:
        raise ApiError(f"الحد الأدنى للطلب لهذا الكود {c.min_order}", 422)
    amount = subtotal * c.value / 100 if c.kind == "percent" else c.value
    amount = min(Decimal(amount).quantize(Decimal("0.01"), ROUND_HALF_UP), subtotal)
    return c, amount


def save(data, project_id, coupon=None):
    require(data, "code", "value")
    kind = data.get("kind", "percent")
    if kind not in ("percent", "fixed"):
        raise ApiError("نوع الخصم غير صالح", 422)
    value = to_decimal(data["value"], "قيمة الخصم")
    if kind == "percent" and not 0 < value <= 100:
        raise ApiError("النسبة بين 1 و100", 422)
    code = data["code"].strip().upper()
    dup = Coupon.query.filter_by(code=code).first()
    if dup and (not coupon or dup.id != coupon.id):
        raise ApiError("الكود مستخدم مسبقًا", 409)
    c = coupon or Coupon(project_id=project_id)
    c.code, c.kind, c.value = code, kind, value
    c.min_order = to_decimal(data.get("min_order"), "الحد الأدنى", 0)
    c.max_uses = to_int(data.get("max_uses"), "عدد الاستخدامات")
    c.is_active = to_bool(data.get("is_active"), True)
    if data.get("expires_at"):
        try:
            c.expires_at = datetime.fromisoformat(data["expires_at"])
        except ValueError:
            raise ApiError("تاريخ الانتهاء غير صالح", 422)
    else:
        c.expires_at = None
    db.session.add(c)
    db.session.commit()
    return c
