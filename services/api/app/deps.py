from app.catalog.pg_repository import PgListingRepository
from app.catalog.repository import ListingRepository
from app.config import settings


def get_repository() -> ListingRepository:
    return PgListingRepository(settings.database_url)
