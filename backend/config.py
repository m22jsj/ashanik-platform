"""ملف الإعدادات — كل قيمة يمكن تجاوزها بمتغيرات البيئة (أو ملف .env)."""
import os

BASE_DIR = os.path.abspath(os.path.dirname(__file__))


def _flag(name, default="1"):
    return os.environ.get(name, default) == "1"


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "CHANGE-ME-BEFORE-DEPLOYMENT")
    TOKEN_MAX_AGE = int(os.environ.get("TOKEN_MAX_AGE", 60 * 60 * 24 * 7))
    RESET_TOKEN_MAX_AGE = 60 * 60  # ساعة
    FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173")

    # SQLite افتراضيًا. للانتقال إلى MySQL: DATABASE_URL=mysql+pymysql://user:pass@host/ashanik?charset=utf8mb4
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL", "sqlite:///" + os.path.join(BASE_DIR, "ashanik.db"))
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    UPLOAD_FOLDER = os.environ.get("UPLOAD_FOLDER", os.path.join(BASE_DIR, "uploads"))
    MAX_CONTENT_LENGTH = 12 * 1024 * 1024
    MAX_IMAGE_BYTES = 5 * 1024 * 1024
    MAX_PRODUCT_IMAGES = 6
    ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp", "gif"}

    CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(",")

    ADMIN_NAME = os.environ.get("ADMIN_NAME", "مديرة المنصة")
    ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@ashanik.local")
    ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "CHANGE-ME-BEFORE-DEPLOYMENT")
    REREVIEW_ON_EDIT = _flag("REREVIEW_ON_EDIT")
    SEED_DEMO_DATA = _flag("SEED_DEMO_DATA")

    # حماية تسجيل الدخول: محاولات فاشلة / نافذة زمنية بالثواني
    LOGIN_MAX_ATTEMPTS = 8
    LOGIN_WINDOW = 300

    # عمولة المنصة الافتراضية (%) — تُعدَّل من لوحة الإدارة
    DEFAULT_COMMISSION = 5.0

    # البريد (اختياري). بدون إعداد SMTP تُطبع الرسائل في سجل الخادم.
    SMTP_HOST = os.environ.get("SMTP_HOST")
    SMTP_PORT = int(os.environ.get("SMTP_PORT", 587))
    SMTP_USER = os.environ.get("SMTP_USER")
    SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD")
    MAIL_FROM = os.environ.get("MAIL_FROM", "no-reply@ashanik.local")

    # العملات المدعومة في عدن: ريال يمني، ريال سعودي، دولار (كم وحدة = 1 دولار — تقريبية وتُعدَّل من لوحة الإدارة)
    CURRENCY_RATES = {"USD": 1, "SAR": 3.75, "YER": 1650}
    CURRENCY_LABELS = {"YER": "ريال يمني", "SAR": "ريال سعودي", "USD": "دولار"}
    DEFAULT_CURRENCY = "YER"
