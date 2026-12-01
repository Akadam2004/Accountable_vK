"""The built app's frontend (spec C21, 3.7).

The built app is one service: FastAPI serves the API under `/api` and the built frontend,
from `frontend/dist`, at every other address, so links to records and a reload work. Every
response carries the security headers that keep the page to its own scripts (C19).
"""

from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse

from backend import config
from backend.config import REPO_ROOT

DIST = REPO_ROOT / "frontend" / "dist"
METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]


def security_headers(supabase_url: str | None) -> dict[str, str]:
    policy = {
        "default-src": "'self'",
        "script-src": "'self'",
        # The charts and the Radix components set styles on elements.
        "style-src": "'self' 'unsafe-inline'",
        # The build may inline a small image or font.
        "img-src": "'self' data:",
        "font-src": "'self' data:",
        "connect-src": " ".join(filter(None, ["'self'", supabase_url])),
        "object-src": "'none'",
        "base-uri": "'self'",
        "form-action": "'self'",
        "frame-ancestors": "'none'",
    }
    return {
        "Content-Security-Policy": "; ".join(f"{name} {value}" for name, value in policy.items()),
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
    }


def _built_file(path: str, dist: Path) -> Path:
    """The built file at `path`, or the app's page for any other address."""
    if path:
        file = (dist / path).resolve()
        if file.is_file() and file.is_relative_to(dist.resolve()):
            return file
    return dist / "index.html"


def serve_built_frontend(app: FastAPI) -> None:
    """Serves the built frontend at every address not under `/api`. Call it after the API's
    routes are added, so they come first."""
    headers = security_headers(config.supabase_url())
    dist = DIST

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.update(headers)
        return response

    # Every method, so that a POST to an address under `/api` that isn't a route is a 404
    # like a GET, not a 405 (spec A13).
    @app.api_route("/{path:path}", methods=METHODS, include_in_schema=False)
    def built_frontend(path: str, request: Request) -> FileResponse:
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404, "Not Found")
        if request.method not in ("GET", "HEAD"):
            raise HTTPException(405, "Method Not Allowed", headers={"Allow": "GET, HEAD"})
        return FileResponse(_built_file(path, dist))
