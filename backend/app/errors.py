"""One error shape for the whole API (spec 2.4, S9).

    {"error": "message", "fields": {"name": "Required"}}

Unexpected errors become a plain 500. Their details go to the console log only.
"""

from __future__ import annotations

import logging
import traceback
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

log = logging.getLogger("accountable")

GENERIC_ERROR = "Something went wrong. Try again."


class AppError(Exception):
    def __init__(
        self,
        status: int,
        error: str,
        fields: dict[str, str] | None = None,
        extra: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(error)
        self.status = status
        self.error = error
        self.fields = fields
        self.extra = extra or {}


class NotFound(AppError):
    def __init__(self, what: str = "record") -> None:
        super().__init__(404, "This record no longer exists")


class Invalid(AppError):
    def __init__(self, fields: dict[str, str], error: str = "Check the highlighted fields") -> None:
        super().__init__(422, error, fields=fields)


class NeedsReopenConfirmation(AppError):
    def __init__(self) -> None:
        super().__init__(
            409,
            "Reopening this deal needs confirmation",
            extra={"needs_confirmation": "reopen"},
        )


def error_body(error: str, fields: dict[str, str] | None = None, **extra: Any) -> dict[str, Any]:
    body: dict[str, Any] = {"error": error}
    if fields:
        body["fields"] = fields
    body.update(extra)
    return body


def error_response(status: int, error: str, fields: dict[str, str] | None = None, **extra: Any) -> JSONResponse:
    return JSONResponse(error_body(error, fields, **extra), status_code=status)


# Model-level checks raise these codes; they become messages on named fields.
MODEL_ERRORS = {
    "NEEDS_LINK": {
        "organization_id": "Choose an organization or a main contact",
        "main_contact_id": "Choose an organization or a main contact",
    },
    "ONE_LINK": {"contact_id": "Choose a contact or a deal"},
}


def _field_message(err: dict[str, Any]) -> str:
    kind = err.get("type", "")
    ctx = err.get("ctx") or {}
    if kind == "missing" or (err.get("input", "") is None and kind.endswith("_type")):
        return "Required"
    if kind in ("string_too_short", "too_short") and ctx.get("min_length") == 1:
        return "Required"
    if kind in ("string_too_long", "too_long"):
        return f"Use {ctx.get('max_length', 0):,} characters or fewer"
    if kind == "extra_forbidden":
        return "Unknown field"
    message = str(err.get("msg", "Invalid value"))
    for prefix in ("Value error, ", "Assertion failed, "):
        if message.startswith(prefix):
            message = message[len(prefix):]
    return message


def validation_fields(errors: list[dict[str, Any]]) -> dict[str, str]:
    fields: dict[str, str] = {}
    for err in errors:
        message = _field_message(err)
        if message in MODEL_ERRORS:
            for key, text in MODEL_ERRORS[message].items():
                fields.setdefault(key, text)
            continue
        loc = [str(p) for p in err.get("loc", ()) if p not in ("body", "query", "path")]
        key = ".".join(loc) or "body"
        fields.setdefault(key, message)
    return fields


_STATUS_MESSAGES = {
    400: "Bad request",
    403: "Forbidden",
    404: "This record no longer exists",
    405: "Method not allowed",
    415: "Send the data as JSON",
}


def install(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_request: Request, exc: AppError) -> JSONResponse:
        return error_response(exc.status, exc.error, exc.fields, **exc.extra)

    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        # Never echo the submitted values back or into the log (S9, S12).
        return error_response(422, "Check the highlighted fields", validation_fields(list(exc.errors())))

    @app.exception_handler(StarletteHTTPException)
    async def _http(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        message = _STATUS_MESSAGES.get(exc.status_code, "Request failed")
        return error_response(exc.status_code, message)

    app.add_middleware(CatchUnexpectedErrors)


def _log_unexpected(method: str, path: str, exc: BaseException) -> None:
    # The traceback frames help debugging; the exception's message is left
    # out because database errors quote the submitted values (S12).
    log.error(
        "Unexpected error on %s %s: %s\n%s",
        method,
        path,
        type(exc).__name__,
        "".join(traceback.format_tb(exc.__traceback__)),
    )


class CatchUnexpectedErrors:
    """Turns any unhandled exception into the plain 500 (S9).

    Done as middleware rather than an exception handler so that the server
    does not also print the exception message, which can hold record contents.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def tracking_send(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, receive, tracking_send)
        except Exception as exc:  # noqa: BLE001 - this is the last line of defence
            _log_unexpected(scope.get("method", ""), scope.get("path", ""), exc)
            if not started:
                await error_response(500, GENERIC_ERROR)(scope, receive, send)
