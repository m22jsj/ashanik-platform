import json

from flask import current_app

from ..extensions import db
from ..models import Setting


def get(key, default=None):
    row = db.session.get(Setting, key)
    return json.loads(row.value) if row else default


def put(key, value):
    row = db.session.get(Setting, key)
    if row:
        row.value = json.dumps(value)
    else:
        db.session.add(Setting(key=key, value=json.dumps(value)))
    db.session.commit()


def rates():
    return {**current_app.config["CURRENCY_RATES"], **get("rates", {})}


def commission_percent():
    return float(get("commission", current_app.config["DEFAULT_COMMISSION"]))
