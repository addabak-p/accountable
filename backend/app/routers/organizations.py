from fastapi import APIRouter, Response

from ..schemas import OrganizationIn, Id
from ..services import organizations as svc
from ..services import timelines
from ..services.common import transaction

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("")
def list_organizations():
    with transaction() as conn:
        return svc.list_organizations(conn)


@router.get("/duplicates")
def duplicates(name: str = "", exclude_id: Id | None = None):
    with transaction() as conn:
        return svc.find_duplicates(conn, name, exclude_id)


@router.post("", status_code=201)
def create(data: OrganizationIn):
    with transaction() as conn:
        return svc.create_organization(conn, data)


@router.get("/{org_id}")
def get(org_id: int):
    with transaction() as conn:
        return svc.get_organization(conn, org_id)


@router.put("/{org_id}")
def update(org_id: int, data: OrganizationIn):
    with transaction() as conn:
        return svc.update_organization(conn, org_id, data)


@router.get("/{org_id}/delete-check")
def delete_check(org_id: int):
    with transaction() as conn:
        return svc.delete_check(conn, org_id)


@router.delete("/{org_id}", status_code=204)
def delete(org_id: int):
    with transaction() as conn:
        svc.delete_organization(conn, org_id)
    return Response(status_code=204)


@router.get("/{org_id}/timeline")
def timeline(org_id: int):
    with transaction() as conn:
        return timelines.organization_timeline(conn, org_id)
