from flask import current_app

from ..extensions import db
from ..models import Category, District, Offer, Product, Project, User

ADEN_DISTRICTS = ["كريتر", "المعلا", "التواهي", "خور مكسر", "الشيخ عثمان", "المنصورة", "دار سعد", "البريقة"]

# الأيقونات أسماء رموز SVG تعرضها الواجهة (انظري frontend/src/components/Icons.tsx)
CATEGORIES = [("عطور وبخور", "perfume"), ("أزياء وعبايات", "shirt"), ("حلويات ومأكولات", "cake"),
              ("مجوهرات وإكسسوارات", "gem"), ("عناية وجمال", "beauty"), ("حِرف يدوية", "craft"),
              ("ديكور ومنزل", "decor"), ("أطفال", "kids"), ("خدمات", "tools"), ("أخرى", "sparkle")]
_LEGACY = dict(zip(["🌸", "👗", "🍰", "💍", "💄", "🧶", "🏺", "🧸", "🛠️", "✨"], [c[1] for c in CATEGORIES]))


def seed():
    cfg = current_app.config
    if not District.query.first():
        db.session.add_all(District(name=n) for n in ADEN_DISTRICTS)
    if not Category.query.first():
        db.session.add_all(Category(name=n, icon=i) for n, i in CATEGORIES)
    for c in Category.query.all():  # ترحيل أيقونات الإيموجي القديمة إلى أسماء رموز SVG
        if c.icon and not c.icon.isascii():
            c.icon = _LEGACY.get(c.icon, "tag")
    if not User.query.filter_by(role="admin").first():
        admin = User(name=cfg["ADMIN_NAME"], email=cfg["ADMIN_EMAIL"], role="admin")
        admin.set_password(cfg["ADMIN_PASSWORD"])
        db.session.add(admin)
    db.session.commit()

    if cfg["SEED_DEMO_DATA"] and not Project.query.first():
        owner = User(name="أمل صالح", email="owner@ashanik.local", phone="967771234567", role="owner")
        owner.set_password("Owner@12345")
        db.session.add(owner)
        db.session.flush()
        crater = District.query.filter_by(name="كريتر").first()
        perf = Category.query.filter_by(name="عطور وبخور").first()
        p = Project(owner_id=owner.id, district_id=crater.id, category_id=perf.id, name="بيت العود",
                    description="عطور وبخور ومباخر يدوية الصنع من قلب كريتر.", whatsapp="967771234567",
                    currency="YER", payment_methods="cod,bank_transfer", bank_details="بنك الكريمي — حساب 0000000 — أمل صالح",
                    shipping_scope="aden", shipping_fee=1000, free_shipping_over=20000,
                    fast_shipping_fee=2500, fast_shipping_hours=24, status="approved", is_featured=True)
        db.session.add(p)
        db.session.flush()
        db.session.add_all([
            Product(project_id=p.id, category_id=perf.id, name="بخور عدني", description="خلطة بخور بالعود والمسك.", price=3500, compare_at_price=4200, stock=25),
            Product(project_id=p.id, category_id=perf.id, name="عطر ورد الطائف", description="زجاجة 50 مل.", price=9000, stock=10),
        ])
        prods = Product.query.filter_by(project_id=p.id).order_by(Product.id).all()
        db.session.add(Offer(text="خصم حتى 15% على البخور", subtitle="عروض بيت العود من كريتر", badge_text="خصم 15%",
                             theme="rose", project_id=p.id, product_id=prods[0].id, sort_order=1))
        db.session.add(Offer(text="شحن سريع خلال 24 ساعة", subtitle="داخل مديريات عدن", badge_text="شحن سريع",
                             theme="plum", project_id=p.id, sort_order=2))
        db.session.add(Offer(text="عشانك — منصة مشاريع النساء في عدن", subtitle="تسوّقي من براندات المحافظة ومديرياتها",
                             badge_text="أهلاً بكِ", theme="gold", sort_order=3))
        db.session.commit()
