from fastapi import APIRouter

from ..services import dashboard as svc
from ..services.common import transaction

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("")
def dashboard():
    with transaction() as conn:
        return svc.dashboard(conn)
