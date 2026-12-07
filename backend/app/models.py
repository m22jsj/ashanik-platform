"""نماذج قاعدة البيانات — متوافقة مع SQLite وMySQL (أطوال صريحة، Numeric للمال، Text للنصوص الطويلة)."""
from datetime import datetime

from werkzeug.security import check_password_hash, generate_password_hash

from .extensions import db

ROLES = ("customer", "owner", "admin")
PROJECT_STATUSES = ("pending", "approved", "rejected")
ORDER_STATUSES = ("pending", "confirmed", "preparing", "shipped", "delivered", "cancelled")
PAYMENT_METHODS = ("cod", "bank_transfer")
PAYMENT_STATUSES = ("unpaid", "paid", "refunded")
SHIPPING_SCOPES = ("district", "aden")  # داخل مديرية المتجر فقط | كل مديريات عدن


def _iso(dt):
    return dt.isoformat() if dt else None


def _num(v):
    return float(v) if v is not None else None


class Setting(db.Model):
    __tablename__ = "settings"
    key = db.Column(db.String(80), primary_key=True)
    value = db.Column(db.Text, nullable=False)


class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(190), nullable=False, unique=True)
    phone = db.Column(db.String(30))
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="customer")
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    projects = db.relationship("Project", back_populates="owner", foreign_keys="Project.owner_id",
                               cascade="all, delete-orphan")

    def set_password(self, raw):
        self.password_hash = generate_password_hash(raw)

    def check_password(self, raw):
        return check_password_hash(self.password_hash, raw)

    def to_dict(self):
        return {"id": self.id, "name": self.name, "email": self.email, "phone": self.phone,
                "role": self.role, "is_active": self.is_active, "created_at": _iso(self.created_at)}


class District(db.Model):
    """مديريات محافظة عدن (الموقع مخصص لمحافظة عدن فقط)."""
    __tablename__ = "districts"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False, unique=True)

    def to_dict(self):
        return {"id": self.id, "name": self.name}


class Category(db.Model):
    __tablename__ = "categories"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), nullable=False, unique=True)
    icon = db.Column(db.String(8))
    image = db.Column(db.String(255))  # صورة التصنيف (اختيارية؛ وإلا تُستخدم صورة أحد منتجاته)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    def to_dict(self):
        return {"id": self.id, "name": self.name, "icon": self.icon, "image": self.image, "is_active": self.is_active}


class Project(db.Model):
    __tablename__ = "projects"
    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    district_id = db.Column(db.Integer, db.ForeignKey("districts.id"), nullable=False, index=True)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id"), index=True)
    name = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text, nullable=False)
    image = db.Column(db.String(255))
    whatsapp = db.Column(db.String(30))
    instagram = db.Column(db.String(120))
    website = db.Column(db.String(255))
    address = db.Column(db.String(255))
    currency = db.Column(db.String(3), nullable=False, default="YER")
    payment_methods = db.Column(db.String(100), nullable=False, default="cod")
    bank_details = db.Column(db.Text)
    shipping_scope = db.Column(db.String(20), nullable=False, default="aden")
    shipping_fee = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    free_shipping_over = db.Column(db.Numeric(12, 2))
    fast_shipping_fee = db.Column(db.Numeric(12, 2))   # NULL = لا يوفّر شحنًا سريعًا
    fast_shipping_hours = db.Column(db.Integer)         # مدة التوصيل السريع بالساعات
    status = db.Column(db.String(20), nullable=False, default="pending", index=True)
    review_note = db.Column(db.String(255))
    reviewed_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    is_featured = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    owner = db.relationship("User", back_populates="projects", foreign_keys=[owner_id])
    district = db.relationship("District")
    category = db.relationship("Category")
    products = db.relationship("Product", back_populates="project", cascade="all, delete-orphan")
    offers = db.relationship("Offer", back_populates="project", cascade="all, delete-orphan")

    def to_dict(self, with_owner=False, full=False):
        d = {"id": self.id, "name": self.name, "description": self.description, "image": self.image,
             "status": self.status, "review_note": self.review_note, "is_featured": self.is_featured,
             "district_id": self.district_id, "district": self.district.name, "category_id": self.category_id,
             "category": self.category.name if self.category else None, "currency": self.currency,
             "owner_id": self.owner_id, "created_at": _iso(self.created_at),
             "free_shipping": float(self.shipping_fee or 0) == 0, "free_over": _num(self.free_shipping_over),
             "fast_shipping": self.fast_shipping_fee is not None, "fast_hours": self.fast_shipping_hours}
        if full:
            d.update({"whatsapp": self.whatsapp, "instagram": self.instagram, "website": self.website,
                      "address": self.address, "payment_methods": self.payment_methods.split(","),
                      "bank_details": self.bank_details, "shipping_scope": self.shipping_scope,
                      "shipping_fee": _num(self.shipping_fee), "free_shipping_over": _num(self.free_shipping_over),
                      "fast_shipping_fee": _num(self.fast_shipping_fee), "fast_shipping_hours": self.fast_shipping_hours})
        if with_owner and self.owner:
            d["owner"] = {"id": self.owner.id, "name": self.owner.name, "email": self.owner.email}
        return d


class Product(db.Model):
    __tablename__ = "products"
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id"), nullable=False, index=True)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id"), index=True)
    name = db.Column(db.String(150), nullable=False)
    description = db.Column(db.Text)
    sku = db.Column(db.String(60))
    price = db.Column(db.Numeric(12, 2), nullable=False)
    compare_at_price = db.Column(db.Numeric(12, 2))
    stock = db.Column(db.Integer, nullable=False, default=0)
    track_stock = db.Column(db.Boolean, nullable=False, default=True)
    image = db.Column(db.String(255))
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    rating_avg = db.Column(db.Float, nullable=False, default=0)
    rating_count = db.Column(db.Integer, nullable=False, default=0)
    sales_count = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    project = db.relationship("Project", back_populates="products")
    category = db.relationship("Category")
    images = db.relationship("ProductImage", cascade="all, delete-orphan", order_by="ProductImage.id")
    comments = db.relationship("Comment", back_populates="product", cascade="all, delete-orphan")

    @property
    def in_stock(self):
        return self.is_active and (not self.track_stock or self.stock > 0)

    def to_dict(self, with_project=False, full=False):
        d = {"id": self.id, "project_id": self.project_id, "name": self.name, "price": _num(self.price),
             "compare_at_price": _num(self.compare_at_price), "currency": self.project.currency,
             "image": self.image, "in_stock": self.in_stock, "is_active": self.is_active,
             "stock": self.stock if self.track_stock else None,
             "category_id": self.category_id, "category": self.category.name if self.category else None,
             "rating_avg": round(self.rating_avg or 0, 1), "rating_count": self.rating_count,
             "sales_count": self.sales_count}
        if full:
            d.update({"description": self.description, "sku": self.sku, "track_stock": self.track_stock,
                      "images": [{"id": i.id, "filename": i.filename} for i in self.images]})
        if with_project:
            p = self.project
            d["project"] = {"id": p.id, "name": p.name, "whatsapp": p.whatsapp, "district": p.district.name,
                            "currency": p.currency, "free_shipping": float(p.shipping_fee or 0) == 0,
                            "free_over": _num(p.free_shipping_over), "fast_shipping": p.fast_shipping_fee is not None,
                            "fast_hours": p.fast_shipping_hours}
        return d


class ProductImage(db.Model):
    __tablename__ = "product_images"
    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    filename = db.Column(db.String(255), nullable=False)


class FileBlob(db.Model):
    """الصور تُخزَّن في قاعدة البيانات حتى تبقى بعد إعادة تشغيل الخادم."""
    __tablename__ = "files"
    name = db.Column(db.String(255), primary_key=True)
    mimetype = db.Column(db.String(100), nullable=False)
    data = db.Column(db.LargeBinary, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)


class Favorite(db.Model):
    __tablename__ = "favorites"
    __table_args__ = (db.UniqueConstraint("user_id", "product_id", name="uq_favorite"),)
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    product = db.relationship("Product")


class CartItem(db.Model):
    __tablename__ = "cart_items"
    __table_args__ = (db.UniqueConstraint("user_id", "product_id", name="uq_cart_item"),)
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False)
    quantity = db.Column(db.Integer, nullable=False, default=1)
    product = db.relationship("Product")


class Comment(db.Model):
    __tablename__ = "comments"
    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    body = db.Column(db.Text, nullable=False)
    rating = db.Column(db.SmallInteger)
    verified = db.Column(db.Boolean, nullable=False, default=False)  # مشتريّة موثّقة
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    product = db.relationship("Product", back_populates="comments")
    user = db.relationship("User")

    def to_dict(self):
        return {"id": self.id, "product_id": self.product_id, "user_id": self.user_id,
                "author": self.user.name if self.user else None, "body": self.body, "rating": self.rating,
                "verified": self.verified, "created_at": _iso(self.created_at)}


class Coupon(db.Model):
    """project_id = NULL → كوبون عام من المنصة."""
    __tablename__ = "coupons"
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(40), nullable=False, unique=True)
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id"), index=True)
    kind = db.Column(db.String(10), nullable=False, default="percent")  # percent | fixed
    value = db.Column(db.Numeric(12, 2), nullable=False)
    min_order = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    max_uses = db.Column(db.Integer)
    used_count = db.Column(db.Integer, nullable=False, default=0)
    expires_at = db.Column(db.DateTime)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    project = db.relationship("Project")

    def to_dict(self):
        return {"id": self.id, "code": self.code, "project_id": self.project_id, "kind": self.kind,
                "value": _num(self.value), "min_order": _num(self.min_order), "max_uses": self.max_uses,
                "used_count": self.used_count, "expires_at": _iso(self.expires_at), "is_active": self.is_active,
                "project": self.project.name if self.project else "المنصة"}


class Order(db.Model):
    """طلب واحد لكل مشروع؛ سلة تحوي منتجات من عدة مشاريع تتحول إلى عدة طلبات."""
    __tablename__ = "orders"
    id = db.Column(db.Integer, primary_key=True)
    number = db.Column(db.String(20), nullable=False, unique=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id"), nullable=False, index=True)
    status = db.Column(db.String(20), nullable=False, default="pending", index=True)
    payment_method = db.Column(db.String(20), nullable=False, default="cod")
    payment_status = db.Column(db.String(20), nullable=False, default="unpaid")
    delivery_method = db.Column(db.String(10), nullable=False, default="standard")  # standard | express
    currency = db.Column(db.String(3), nullable=False)
    subtotal = db.Column(db.Numeric(12, 2), nullable=False)
    discount = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    shipping_fee = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    total = db.Column(db.Numeric(12, 2), nullable=False)
    commission = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    coupon_code = db.Column(db.String(40))
    ship_name = db.Column(db.String(120), nullable=False)
    ship_phone = db.Column(db.String(30), nullable=False)
    ship_district = db.Column(db.String(100), nullable=False)
    ship_address = db.Column(db.String(255), nullable=False)
    notes = db.Column(db.Text)
    tracking_note = db.Column(db.String(255))
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    customer = db.relationship("User")
    project = db.relationship("Project")
    items = db.relationship("OrderItem", cascade="all, delete-orphan")

    def to_dict(self, seller_view=False):
        d = {"id": self.id, "number": self.number, "status": self.status, "payment_method": self.payment_method, "delivery_method": self.delivery_method,
             "payment_status": self.payment_status, "currency": self.currency, "subtotal": _num(self.subtotal),
             "discount": _num(self.discount), "shipping_fee": _num(self.shipping_fee), "total": _num(self.total),
             "coupon_code": self.coupon_code, "notes": self.notes, "tracking_note": self.tracking_note,
             "project": {"id": self.project.id, "name": self.project.name, "whatsapp": self.project.whatsapp,
                         "bank_details": self.project.bank_details},
             "ship": {"name": self.ship_name, "phone": self.ship_phone,
                      "district": self.ship_district, "address": self.ship_address},
             "items": [i.to_dict() for i in self.items], "created_at": _iso(self.created_at)}
        if seller_view:
            d["customer"] = {"id": self.customer.id, "name": self.customer.name}
            d["commission"] = _num(self.commission)
            d["net"] = _num(self.total - self.commission)
        return d


class OrderItem(db.Model):
    __tablename__ = "order_items"
    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id"), nullable=False, index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), index=True)
    name = db.Column(db.String(150), nullable=False)
    image = db.Column(db.String(255))
    unit_price = db.Column(db.Numeric(12, 2), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)

    def to_dict(self):
        return {"id": self.id, "product_id": self.product_id, "name": self.name, "image": self.image,
                "unit_price": _num(self.unit_price), "quantity": self.quantity,
                "line_total": _num(self.unit_price * self.quantity)}


class Notification(db.Model):
    __tablename__ = "notifications"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    title = db.Column(db.String(150), nullable=False)
    body = db.Column(db.String(255))
    link = db.Column(db.String(190))
    is_read = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        return {"id": self.id, "title": self.title, "body": self.body, "link": self.link,
                "is_read": self.is_read, "created_at": _iso(self.created_at)}


class Offer(db.Model):
    """عرض ترويجي: يظهر كشريحة في البانر المتحرك (صورة + نص) وكنص في الشريط العلوي."""
    __tablename__ = "offers"
    id = db.Column(db.Integer, primary_key=True)
    text = db.Column(db.String(255), nullable=False)          # عنوان العرض
    subtitle = db.Column(db.String(255))
    badge_text = db.Column(db.String(60))                      # مثل «خصم حتى 85%»
    image = db.Column(db.String(255))
    theme = db.Column(db.String(20), nullable=False, default="rose")
    sort_order = db.Column(db.Integer, nullable=False, default=0)
    project_id = db.Column(db.Integer, db.ForeignKey("projects.id"), index=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), index=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    project = db.relationship("Project", back_populates="offers")
    product = db.relationship("Product")

    def to_dict(self):
        prod = self.product if self.product and self.product.is_active else None
        return {"id": self.id, "text": self.text, "title": self.text, "subtitle": self.subtitle,
                "badge_text": self.badge_text, "theme": self.theme, "sort_order": self.sort_order,
                "image": self.image or (prod.image if prod else None),
                "own_image": self.image, "project_id": self.project_id, "product_id": self.product_id,
                "project": self.project.name if self.project else None,
                "product": prod.to_dict() if prod else None, "is_active": self.is_active}
