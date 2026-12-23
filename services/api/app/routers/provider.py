from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.auth import CurrentUser, require_role
from app.catalog import service
from app.catalog.models import PostcodeIn, PostcodeOut, ProfileOut, ServiceIn, ServiceOut
from app.catalog.repository import DuplicatePostcode, DuplicateService, ListingRepository
from app.deps import get_repository

router = APIRouter(prefix="/provider")

Owner = Annotated[CurrentUser, Depends(require_role("provider"))]
Repo = Annotated[ListingRepository, Depends(get_repository)]


def _not_found(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


@router.get("/profile")
def get_profile(user: Owner, repo: Repo) -> ProfileOut:
    try:
        return service.get_profile(repo, user.sub)
    except service.ProfileNotFound:
        raise _not_found("No provider profile") from None


@router.post("/services", status_code=status.HTTP_201_CREATED)
def add_service(body: ServiceIn, user: Owner, repo: Repo) -> ServiceOut:
    try:
        return service.add_service(repo, user.sub, body.name, body.price)
    except service.ProfileNotFound:
        raise _not_found("No provider profile") from None
    except DuplicateService:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "You already list a service by that name"
        ) from None


@router.put("/services/{service_id}")
def update_service(service_id: UUID, body: ServiceIn, user: Owner, repo: Repo) -> ServiceOut:
    try:
        return service.update_service(repo, user.sub, service_id, body.name, body.price)
    except (service.ProfileNotFound, service.ListingNotFound):
        raise _not_found("No such service") from None
    except DuplicateService:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "You already list a service by that name"
        ) from None


@router.delete("/services/{service_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_service(service_id: UUID, user: Owner, repo: Repo) -> Response:
    try:
        service.remove_service(repo, user.sub, service_id)
    except (service.ProfileNotFound, service.ListingNotFound):
        raise _not_found("No such service") from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/postcodes", status_code=status.HTTP_201_CREATED)
def add_postcode(body: PostcodeIn, user: Owner, repo: Repo) -> PostcodeOut:
    try:
        return service.add_postcode(repo, user.sub, body.code)
    except service.ProfileNotFound:
        raise _not_found("No provider profile") from None
    except DuplicatePostcode:
        raise HTTPException(status.HTTP_409_CONFLICT, "You already serve that postcode") from None


@router.delete("/postcodes/{code}", status_code=status.HTTP_204_NO_CONTENT)
def remove_postcode(code: str, user: Owner, repo: Repo) -> Response:
    try:
        service.remove_postcode(repo, user.sub, code)
    except (service.ProfileNotFound, service.ListingNotFound):
        raise _not_found("No such postcode") from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)
