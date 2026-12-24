"""Keeps the API to this computer and this app (spec section 3).

- S3: only a Host of localhost or 127.0.0.1 (Starlette's TrustedHostMiddleware).
- S2: a request with an Origin header that isn't the app's own address gets 403.
  The app's own address is the one the browser asked for, the Host header;
  through Vite's proxy that's the Vite address. No CORS headers are ever sent.
- S4: a request with a body must send Content-Type: application/json, or 415.

Order: trusted host, then origin and content type, then the routes.
"""

from __future__ import annotations

import logging
from urllib.parse import urlsplit

from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.types import ASGIApp, Receive, Scope, Send

from .errors import error_response

ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
BODY_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def _header(scope: Scope, name: bytes) -> str | None:
    for key, value in scope.get("headers", []):
        if key == name:
            return value.decode("latin-1")
    return None


def origin_allowed(origin: str, host: str | None) -> bool:
    if not host:
        return False
    try:
        parts = urlsplit(origin)
    except ValueError:  # Not an address at all, such as "http://[bad".
        return False
    if parts.scheme != "http" or not parts.netloc:
        return False
    hostname = (parts.hostname or "").lower()
    return hostname in ALLOWED_HOSTS and parts.netloc.lower() == host.lower()


def has_body(scope: Scope) -> bool:
    length = _header(scope, b"content-length")
    if length is not None:
        try:
            return int(length) > 0
        except ValueError:
            return True
    return _header(scope, b"transfer-encoding") is not None


def is_json(content_type: str | None) -> bool:
    if not content_type:
        return False
    return content_type.split(";", 1)[0].strip().lower() == "application/json"


class OriginAndContentTypeMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        origin = _header(scope, b"origin")
        if origin is not None and not origin_allowed(origin, _header(scope, b"host")):
            await error_response(403, "Requests from other websites are not allowed")(scope, receive, send)
            return

        if scope["method"] in BODY_METHODS and has_body(scope) and not is_json(_header(scope, b"content-type")):
            await error_response(415, "Send the data as JSON")(scope, receive, send)
            return

        await self.app(scope, receive, send)


class _NoQueryInAccessLog(logging.Filter):
    """Access log lines keep the path but drop the query string, which can hold
    names or emails from duplicate checks (S12)."""

    def filter(self, record: logging.LogRecord) -> bool:
        args = record.args
        if isinstance(args, tuple) and len(args) >= 3 and isinstance(args[2], str):
            record.args = (*args[:2], args[2].split("?", 1)[0], *args[3:])
        return True


def install(app: FastAPI) -> None:
    # Added inner first: Starlette wraps each new middleware around the previous ones.
    app.add_middleware(OriginAndContentTypeMiddleware)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
    access = logging.getLogger("uvicorn.access")
    if not any(isinstance(f, _NoQueryInAccessLog) for f in access.filters):
        access.addFilter(_NoQueryInAccessLog())
