from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.auth import require_role
from app.catalog import service
from app.catalog.models import ServiceIn
from app.catalog.repository import ListingRepository, StaleChange
from app.deps import get_repository

router = APIRouter(prefix="/operations", dependencies=[Depends(require_role("operations"))])

Repo = Annotated[ListingRepository, Depends(get_repository)]


@router.post("/services/{service_id}/approve", status_code=status.HTTP_204_NO_CONTENT)
def approve_service(service_id: UUID, body: ServiceIn, repo: Repo) -> Response:
    """Approve the name and price the reviewer saw; 409 if the provider has edited them since."""
    try:
        service.approve_service(repo, service_id, body.name, body.price)
    except service.ListingNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such service") from None
    except StaleChange:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "The service changed since it was reviewed"
        ) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/providers/{provider_id}/postcodes/{code}/approve", status_code=status.HTTP_204_NO_CONTENT
)
def approve_postcode(provider_id: UUID, code: str, repo: Repo) -> Response:
    try:
        service.approve_postcode(repo, provider_id, code)
    except service.ListingNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No such postcode") from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)
