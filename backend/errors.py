"""Plain-English errors (spec A10).

FastAPI's validation errors become status 422 with the first message as `detail`
and every field's message in `errors`:

    {"detail": "Name is required.", "errors": [{"field": "name", "message": "Name is required."}]}

Other errors are raised as `HTTPException` with a plain-English `detail`: 404 for a
missing record ("That deal doesn't exist.") and 409 for an edit to a stage change.
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

LABELS = {
    "name": "Name",
    "website": "Website",
    "industry": "Industry",
    "notes": "Notes",
    "email": "Email",
    "phone": "Phone",
    "job_title": "Job title",
    "organization_id": "Organization",
    "contact_id": "Contact",
    "deal_id": "Deal",
    "status": "Status",
    "stage": "Stage",
    "value": "Value",
    "probability": "Probability",
    "close_date": "Close date",
    "type": "Type",
    "description": "Description",
    "occurred_at": "Date",
    "follow_up_date": "Follow-up date",
    "done": "Done",
    "after_id": "Position",
    "version": "Version",
}

LOCATIONS = {"body", "query", "path"}


def _field(loc) -> str:
    names = [str(part) for part in loc if str(part) not in LOCATIONS and not isinstance(part, int)]
    return names[-1] if names else "request"


def _message(error: dict, field: str) -> str:
    kind = error.get("type", "")
    label = LABELS.get(field, field.replace("_", " ").capitalize())
    if kind == "value_error":
        ctx_error = (error.get("ctx") or {}).get("error")
        message = str(ctx_error) if ctx_error else error.get("msg", "")
        return message.removeprefix("Value error, ")
    if kind == "missing":
        return f"{label} is required."
    if kind in ("literal_error", "enum"):
        return f"Choose a {label.lower()} from the list."
    if kind.startswith("int_") or kind == "int_parsing":
        return f"{label} must be a whole number."
    if kind.startswith("date"):
        return f"{label} must be a date, like 2026-03-12."
    if kind.startswith("datetime"):
        return f"{label} must be a date and time, like 2026-03-12T09:30."
    if kind.startswith("bool"):
        return f"{label} must be true or false."
    if kind == "string_type":
        return f"{label} must be text."
    if kind == "string_too_long":
        return f"{label} is too long."
    if kind == "json_invalid":
        return "The request couldn't be read. Try again."
    return f"{label} isn't valid."


async def validation_error_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = []
    seen: set[str] = set()
    for error in exc.errors():
        field = _field(error.get("loc", ()))
        if field in seen:
            continue
        seen.add(field)
        errors.append({"field": field, "message": _message(error, field)})
    detail = errors[0]["message"] if errors else "Check the details and try again."
    return JSONResponse(status_code=422, content={"detail": detail, "errors": errors})


def field_error(field: str, message: str) -> RequestValidationError:
    """A 422 for one field, worded like the others. Raise it from a route or query."""
    return RequestValidationError([{"type": "value_error", "loc": ("body", field), "msg": message}])


def register(app: FastAPI) -> None:
    app.exception_handler(RequestValidationError)(validation_error_handler)
