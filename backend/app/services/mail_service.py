import smtplib
from email.message import EmailMessage

from flask import current_app


def send(to, subject, body):
    """يرسل عبر SMTP إن كان مضبوطًا، وإلا يطبع الرسالة في سجل الخادم (مفيد للتطوير)."""
    cfg = current_app.config
    if not cfg["SMTP_HOST"]:
        current_app.logger.warning("[MAIL → %s] %s\n%s", to, subject, body)
        return
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = cfg["MAIL_FROM"], to, subject
    msg.set_content(body)
    try:
        with smtplib.SMTP(cfg["SMTP_HOST"], cfg["SMTP_PORT"], timeout=10) as s:
            s.starttls()
            if cfg["SMTP_USER"]:
                s.login(cfg["SMTP_USER"], cfg["SMTP_PASSWORD"])
            s.send_message(msg)
    except Exception:  # لا نُسقط الطلب بسبب فشل البريد
        current_app.logger.exception("mail failed")
