from flask import Blueprint, g, request

from ..models import Product, Project
from ..services import product_service, project_service
from ..utils import auth_required, current_user_optional, ok, paginate, payload

bp = Blueprint("projects", __name__, url_prefix="/api")


@bp.get("/projects")
def list_projects():
    rows, meta = paginate(project_service.list_public(request.args), 12)
    return ok([p.to_dict() for p in rows], meta=meta)


@bp.get("/projects/mine")
@auth_required("owner", "admin")
def my_projects():
    rows = Project.query.filter_by(owner_id=g.user.id).order_by(Project.created_at.desc()).all()
    return ok([p.to_dict(full=True) for p in rows])


@bp.get("/projects/<int:pid>")
def get_project(pid):
    user = current_user_optional()
    p = project_service.get_visible(pid, user)
    return ok(p.to_dict(with_owner=True, full=True))


@bp.post("/projects")
@auth_required("owner", "admin")
def create_project():
    return ok(project_service.create(g.user, payload(), request.files.get("image")).to_dict(full=True), 201)


@bp.put("/projects/<int:pid>")
@auth_required("owner", "admin")
def update_project(pid):
    p = project_service.get_owned(pid, g.user)
    return ok(project_service.update(p, payload(), request.files.get("image")).to_dict(full=True))


@bp.delete("/projects/<int:pid>")
@auth_required("owner", "admin")
def delete_project(pid):
    project_service.delete(project_service.get_owned(pid, g.user))
    return ok({"deleted": pid})


@bp.get("/projects/<int:pid>/products")
def project_products(pid):
    user = current_user_optional()
    project = project_service.get_visible(pid, user)
    if user and (user.role == "admin" or user.id == project.owner_id):  # صاحبة المشروع ترى كل منتجاتها
        rows = Product.query.filter_by(project_id=pid).order_by(Product.id.desc()).all()
        return ok([p.to_dict() for p in rows])
    rows, meta = paginate(product_service.list_public(request.args, project_id=pid), 24)
    return ok([p.to_dict() for p in rows], meta=meta)


@bp.post("/projects/<int:pid>/products")
@auth_required("owner", "admin")
def add_product(pid):
    project = project_service.get_owned(pid, g.user)
    prod = product_service.create(project, payload(), request.files.getlist("images"))
    return ok(prod.to_dict(full=True), 201)
