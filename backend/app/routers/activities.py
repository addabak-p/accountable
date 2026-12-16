from fastapi import APIRouter, Response

from ..schemas import ActivityIn
from ..services import activities as svc
from ..services.common import transaction

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("", status_code=201)
def create(data: ActivityIn):
    with transaction() as conn:
        return svc.create_activity(conn, data)


@router.get("/{activity_id}")
def get(activity_id: int):
    with transaction() as conn:
        return svc.get_activity(conn, activity_id)


@router.put("/{activity_id}")
def update(activity_id: int, data: ActivityIn):
    with transaction() as conn:
        return svc.update_activity(conn, activity_id, data)


@router.post("/{activity_id}/done")
def done(activity_id: int):
    with transaction() as conn:
        return svc.mark_done(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete(activity_id: int):
    with transaction() as conn:
        svc.delete_activity(conn, activity_id)
    return Response(status_code=204)
