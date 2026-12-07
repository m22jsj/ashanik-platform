import os
import uuid

from flask import current_app

from ..utils import ApiError


def save_image(file):
    """يحفظ صورة ويعيد اسم الملف (أو None إن لم يُرفع شيء)."""
    if not file or not file.filename:
        return None
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in current_app.config["ALLOWED_EXTENSIONS"]:
        raise ApiError("صيغة الصورة غير مدعومة (png, jpg, webp, gif)", 422)
    head = file.stream.read(12)
    file.stream.seek(0, os.SEEK_END)
    size = file.stream.tell()
    file.stream.seek(0)
    sigs = (b"\x89PNG", b"\xff\xd8\xff", b"GIF8", b"RIFF")
    if not head.startswith(sigs):
        raise ApiError("الملف ليس صورة صالحة", 422)
    if size > current_app.config["MAX_IMAGE_BYTES"]:
        raise ApiError("حجم الصورة يتجاوز 5MB", 422)
    name = f"{uuid.uuid4().hex}.{ext}"
    file.save(os.path.join(current_app.config["UPLOAD_FOLDER"], name))
    return name


def delete_image(name):
    if not name:
        return
    path = os.path.join(current_app.config["UPLOAD_FOLDER"], os.path.basename(name))
    if os.path.isfile(path):
        os.remove(path)
