from fastapi import APIRouter, Response

from ..schemas import DealIn, DealMove
from ..services import deals as svc
from ..services import timelines
from ..services.common import transaction

router = APIRouter(prefix="/api/deals", tags=["deals"])


@router.get("")
def list_deals():
    with transaction() as conn:
        return svc.list_deals(conn)


@router.post("", status_code=201)
def create(data: DealIn):
    with transaction() as conn:
        return svc.create_deal(conn, data)


@router.get("/{deal_id}")
def get(deal_id: int):
    with transaction() as conn:
        return svc.get_deal(conn, deal_id)


@router.put("/{deal_id}")
def update(deal_id: int, data: DealIn):
    with transaction() as conn:
        return svc.update_deal(conn, deal_id, data)


@router.post("/{deal_id}/move")
def move(deal_id: int, data: DealMove):
    with transaction() as conn:
        return svc.move_deal(conn, deal_id, data)


@router.get("/{deal_id}/history")
def history(deal_id: int):
    """Read only: the API has no route that changes the stage history (R14)."""
    with transaction() as conn:
        return svc.history(conn, deal_id)


@router.get("/{deal_id}/delete-check")
def delete_check(deal_id: int):
    with transaction() as conn:
        return svc.delete_check(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete(deal_id: int):
    with transaction() as conn:
        svc.delete_deal(conn, deal_id)
    return Response(status_code=204)


@router.get("/{deal_id}/timeline")
def timeline(deal_id: int):
    with transaction() as conn:
        return timelines.deal_timeline(conn, deal_id)
