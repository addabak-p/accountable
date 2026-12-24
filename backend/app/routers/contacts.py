from typing import Literal

from fastapi import APIRouter, Response

from ..schemas import ContactIn, Id
from ..services import contacts as svc
from ..services import timelines
from ..services.common import transaction

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("")
def list_contacts(status: Literal["lead", "qualified", "customer"] | None = None):
    with transaction() as conn:
        return svc.list_contacts(conn, status)


@router.get("/duplicates")
def duplicates(email: str = "", exclude_id: Id | None = None):
    with transaction() as conn:
        return svc.find_duplicates(conn, email, exclude_id)


@router.post("", status_code=201)
def create(data: ContactIn):
    with transaction() as conn:
        return svc.create_contact(conn, data)


@router.get("/{contact_id}")
def get(contact_id: int):
    with transaction() as conn:
        return svc.get_contact(conn, contact_id)


@router.put("/{contact_id}")
def update(contact_id: int, data: ContactIn):
    with transaction() as conn:
        return svc.update_contact(conn, contact_id, data)


@router.get("/{contact_id}/delete-check")
def delete_check(contact_id: int):
    with transaction() as conn:
        return svc.delete_check(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete(contact_id: int):
    with transaction() as conn:
        svc.delete_contact(conn, contact_id)
    return Response(status_code=204)


@router.get("/{contact_id}/timeline")
def timeline(contact_id: int):
    with transaction() as conn:
        return timelines.contact_timeline(conn, contact_id)
