from typing import Annotated

from fastapi import APIRouter, Depends, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse, Response

from app.auth import CurrentUser, get_current_user
from app.config import settings
from app.sketch import SketchError, make_sketch

router = APIRouter()

ERROR_STATUS = {"too_large": 413, "unsupported_type": 415, "unreadable": 422}


@router.post("/sketch", response_class=Response)
async def create_sketch(request: Request, _user: Annotated[CurrentUser, Depends(get_current_user)]):
    limit = settings.sketch_max_bytes
    body = bytearray()
    # Stop one byte past the limit so an oversized upload is never fully buffered.
    async for chunk in request.stream():
        body += chunk
        if len(body) > limit:
            break
    try:
        # CPU-bound decode/blur/blend: keep it off the event loop.
        png = await run_in_threadpool(make_sketch, bytes(body), max_bytes=limit)
    except SketchError as err:
        return JSONResponse({"code": err.code}, status_code=ERROR_STATUS[err.code])
    return Response(png, media_type="image/png")
