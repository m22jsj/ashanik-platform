"""ترحيل بيانات SQLite الحالية إلى قاعدة Render (PostgreSQL).

الاستخدام:
    cd backend
    python ../scripts/migrate_to_postgres.py "postgresql://user:pass@host/db"

ينسخ كل الجداول كما هي (يمسح محتوى القاعدة الهدف أولًا).
"""
import sqlite3
import sys

import sqlalchemy as sa

TABLES = ["settings", "districts", "categories", "users", "projects", "products",
          "product_images", "offers", "coupons", "orders", "order_items",
          "cart_items", "favorites", "comments", "notifications", "files"]


def main():
    if len(sys.argv) != 2:
        print("usage: migrate_to_postgres.py <postgres-url>")
        sys.exit(1)
    target_url = sys.argv[1]
    sqlite_path = "ashanik.db"

    src = sqlite3.connect(sqlite_path)
    src.row_factory = sqlite3.Row
    tgt = sa.create_engine(target_url, pool_pre_ping=True)
    md = sa.MetaData()
    md.reflect(tgt)

    with tgt.begin() as conn:
        for name in reversed(TABLES):
            if name in md.tables:
                conn.execute(sa.text(f'TRUNCATE TABLE "{name}" CASCADE'))

        for name in TABLES:
            if name not in md.tables:
                print(f"skip {name}: not in target")
                continue
            table = md.tables[name]
            try:
                rows = src.execute(f'SELECT * FROM "{name}"').fetchall()
            except sqlite3.OperationalError:
                print(f"skip {name}: not in sqlite")
                continue
            payload = []
            for row in rows:
                item = {}
                for col in table.columns:
                    if col.name not in row.keys():
                        continue
                    val = row[col.name]
                    if isinstance(col.type, sa.Boolean) and val is not None:
                        val = bool(val)
                    item[col.name] = val
                payload.append(item)
            if payload:
                conn.execute(table.insert(), payload)
            print(f"copied {len(payload):>4} rows -> {name}")

        for name in TABLES:
            if name not in md.tables:
                continue
            table = md.tables[name]
            pk = list(table.primary_key.columns)
            if len(pk) == 1 and isinstance(pk[0].type, sa.Integer):
                col = pk[0].name
                conn.execute(sa.text(
                    f"SELECT setval(pg_get_serial_sequence('\"{name}\"', '{col}'), "
                    f"COALESCE((SELECT MAX(\"{col}\") FROM \"{name}\"), 1))"))
    print("done ✔")


if __name__ == "__main__":
    main()
