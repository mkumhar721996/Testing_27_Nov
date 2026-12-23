from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response

from app.providers import PgProviderRepository, ProviderProfile, ProviderRepository

router = APIRouter()


def get_repository() -> ProviderRepository:
    return PgProviderRepository()


@router.get("/providers/{provider_id}")
def get_provider(
    provider_id: UUID,
    response: Response,
    repo: Annotated[ProviderRepository, Depends(get_repository)],
) -> ProviderProfile:
    # Public on purpose: a customer views a profile before signing in or booking.
    profile = repo.get_profile(provider_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Provider not found")
    response.headers["Cache-Control"] = "no-store"
    return profile
