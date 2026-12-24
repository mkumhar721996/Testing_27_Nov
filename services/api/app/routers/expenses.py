from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from app.auth import CurrentUser, get_current_user
from app.categories.repository import CategoryRepository
from app.expenses.models import ExpenseCreate, ExpenseOut, ExpenseUpdate
from app.expenses.repository import ExpenseRepository, PostgresExpenseRepository
from app.organizations.models import OrganizationOut
from app.organizations.repository import OrganizationRepository
from app.routers.categories import get_repository as get_category_repository
from app.routers.organizations import _get_or_404
from app.routers.organizations import get_repository as get_organization_repository

router = APIRouter(prefix="/organizations/{org_id}/expenses", dependencies=[Depends(get_current_user)])

MAX_RECEIPT_BYTES = 10 * 1024 * 1024

# Content type -> the leading bytes a real file of that type starts with.
_SIGNATURES: dict[str, tuple[bytes, ...]] = {
    "application/pdf": (b"%PDF-",),
    "image/png": (b"\x89PNG\r\n\x1a\n",),
    "image/jpeg": (b"\xff\xd8\xff",),
    "image/gif": (b"GIF87a", b"GIF89a"),
    "image/webp": (b"RIFF",),
}


@lru_cache
def get_repository() -> ExpenseRepository:
    return PostgresExpenseRepository()


User = Annotated[CurrentUser, Depends(get_current_user)]
Organizations = Annotated[OrganizationRepository, Depends(get_organization_repository)]
Categories = Annotated[CategoryRepository, Depends(get_category_repository)]
Repo = Annotated[ExpenseRepository, Depends(get_repository)]


def _not_found() -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, detail="Expense not found")


def _check_category(categories: CategoryRepository, org_id: str, category_id: object) -> None:
    if categories.get_for_org(org_id, str(category_id)) is None:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Choose one of your organization's categories.",
        )


def _editable(
    repo: ExpenseRepository, org: OrganizationOut, org_id: str, expense_id: str, user: CurrentUser
) -> None:
    """404 unknown, 403 neither owner nor admin, 409 locked."""
    expense = repo.get(org_id, expense_id, user.sub, "admin")  # lookup ignores visibility
    if expense is None:
        raise _not_found()
    if org.role != "admin" and expense.owner_sub != user.sub:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, detail="Only its owner or an admin can edit this expense."
        )
    if expense.status != "draft":
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail="Submitted and approved expenses are locked."
        )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_expense(
    org_id: str,
    body: ExpenseCreate,
    user: User,
    organizations: Organizations,
    categories: Categories,
    repo: Repo,
) -> ExpenseOut:
    _get_or_404(organizations, org_id, user)
    _check_category(categories, org_id, body.category_id)
    return repo.create(org_id, user.sub, body)


@router.get("")
def list_expenses(
    org_id: str, user: User, organizations: Organizations, repo: Repo
) -> list[ExpenseOut]:
    org = _get_or_404(organizations, org_id, user)
    return repo.list_for(org_id, user.sub, org.role)


@router.get("/{expense_id}")
def get_expense(
    org_id: str, expense_id: str, user: User, organizations: Organizations, repo: Repo
) -> ExpenseOut:
    org = _get_or_404(organizations, org_id, user)
    expense = repo.get(org_id, expense_id, user.sub, org.role)
    if expense is None:
        raise _not_found()
    return expense


@router.patch("/{expense_id}")
def update_expense(
    org_id: str,
    expense_id: str,
    body: ExpenseUpdate,
    user: User,
    organizations: Organizations,
    categories: Categories,
    repo: Repo,
) -> ExpenseOut:
    org = _get_or_404(organizations, org_id, user)
    _editable(repo, org, org_id, expense_id, user)
    _check_category(categories, org_id, body.category_id)
    updated = repo.update(org_id, expense_id, user.sub, org.role, body)
    if updated is None:
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail="Submitted and approved expenses are locked."
        )
    return updated


async def _read_receipt(request: Request) -> bytes:
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > MAX_RECEIPT_BYTES:
        raise _too_large()
    chunks: list[bytes] = []
    size = 0
    async for chunk in request.stream():
        size += len(chunk)
        if size > MAX_RECEIPT_BYTES:
            raise _too_large()
        chunks.append(chunk)
    return b"".join(chunks)


def _too_large() -> HTTPException:
    return HTTPException(
        status.HTTP_413_CONTENT_TOO_LARGE, detail="Receipts can be up to 10 MB."
    )


def _unsupported() -> HTTPException:
    return HTTPException(
        status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Attach a JPG, PNG, GIF, WebP or PDF receipt."
    )


def _matches_type(content_type: str, content: bytes) -> bool:
    signatures = _SIGNATURES.get(content_type)
    if signatures is None:
        return False
    if content_type == "image/webp":
        return content.startswith(b"RIFF") and content[8:12] == b"WEBP"
    return content.startswith(signatures)


def _clean_filename(name: str) -> str:
    name = name.replace("\\", "/").rsplit("/", 1)[-1].strip()
    return name[:200] or "receipt"


@router.post("/{expense_id}/receipt", status_code=status.HTTP_201_CREATED)
async def attach_receipt(
    org_id: str,
    expense_id: str,
    request: Request,
    user: User,
    organizations: Organizations,
    repo: Repo,
    filename: str = "receipt",
) -> ExpenseOut:
    org = _get_or_404(organizations, org_id, user)
    _editable(repo, org, org_id, expense_id, user)
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type not in _SIGNATURES:
        raise _unsupported()
    if repo.get_receipt(expense_id) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="This expense already has a receipt.")
    content = await _read_receipt(request)
    if not _matches_type(content_type, content):
        raise _unsupported()
    if not repo.set_receipt(expense_id, _clean_filename(filename), content_type, content):
        raise HTTPException(status.HTTP_409_CONFLICT, detail="This expense already has a receipt.")
    expense = repo.get(org_id, expense_id, user.sub, org.role)
    assert expense is not None
    return expense


@router.get("/{expense_id}/receipt")
def get_receipt(
    org_id: str, expense_id: str, user: User, organizations: Organizations, repo: Repo
) -> Response:
    org = _get_or_404(organizations, org_id, user)
    if repo.get(org_id, expense_id, user.sub, org.role) is None:
        raise _not_found()
    found = repo.get_receipt(expense_id)
    if found is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="No receipt attached")
    meta, content = found
    return Response(
        content=content,
        media_type=meta.content_type,
        headers={
            "Content-Disposition": "inline",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "sandbox",
        },
    )


@router.delete("/{expense_id}/receipt", status_code=status.HTTP_204_NO_CONTENT)
def remove_receipt(
    org_id: str, expense_id: str, user: User, organizations: Organizations, repo: Repo
) -> Response:
    org = _get_or_404(organizations, org_id, user)
    _editable(repo, org, org_id, expense_id, user)
    repo.delete_receipt(expense_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
