import os
import uuid

from flask import current_app

from ..extensions import db
from ..models import FileBlob
from ..utils import ApiError

MIMETYPES = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg",
             "webp": "image/webp", "gif": "image/gif"}


def save_image(file):
    """يحفظ صورة في قاعدة البيانات ويعيد اسم الملف (أو None إن لم يُرفع شيء)."""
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
    data = file.stream.read()
    name = f"{uuid.uuid4().hex}.{ext}"
    db.session.add(FileBlob(name=name, mimetype=MIMETYPES.get(ext, "application/octet-stream"), data=data))
    return name


def delete_image(name):
    if not name:
        return
    blob = db.session.get(FileBlob, os.path.basename(name))
    if blob:
        db.session.delete(blob)
    path = os.path.join(current_app.config["UPLOAD_FOLDER"], os.path.basename(name))
    if os.path.isfile(path):
        os.remove(path)


def import_disk_images():
    """ينقل الصور القديمة من مجلد uploads إلى قاعدة البيانات (مرة واحدة)."""
    folder = current_app.config["UPLOAD_FOLDER"]
    if not os.path.isdir(folder):
        return
    existing = {name for (name,) in db.session.query(FileBlob.name).all()}
    added = False
    for fn in os.listdir(folder):
        if fn in existing or fn.startswith("."):
            continue
        ext = fn.rsplit(".", 1)[-1].lower() if "." in fn else ""
        if ext not in MIMETYPES:
            continue
        with open(os.path.join(folder, fn), "rb") as fh:
            data = fh.read()
        db.session.add(FileBlob(name=fn, mimetype=MIMETYPES[ext], data=data))
        added = True
    if added:
        db.session.commit()
