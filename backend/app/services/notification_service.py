from ..extensions import db
from ..models import Notification


def notify(user_id, title, body=None, link=None, commit=False):
    db.session.add(Notification(user_id=user_id, title=title, body=body, link=link))
    if commit:
        db.session.commit()


def mark_read(user, nid=None):
    q = Notification.query.filter_by(user_id=user.id, is_read=False)
    if nid:
        q = q.filter_by(id=nid)
    q.update({"is_read": True})
    db.session.commit()
