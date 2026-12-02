"""Export: records as CSV files, and all four kinds in one .zip (spec 2.10, A14, A15)."""

import csv
import io
import zipfile
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.engine import Connection

from backend import clock, db
from backend.crm import activities, contacts, deals, organizations
from backend.crm.stages import STAGE_NAMES

NOT_FOUND = "That kind of record can't be exported."

# ---------- Values ----------

# A spreadsheet runs text starting with one of these as a formula (spec C28).
FORMULA_STARTS = ("=", "+", "-", "@", "\t", "\r")


def text(value: str | None) -> str:
    if not value:
        return ""
    return f"'{value}" if value.startswith(FORMULA_STARTS) else value


def number(value: int | None) -> str:
    return "" if value is None else str(value)


def day(value: date | None) -> str:
    return "" if value is None else value.isoformat()


def moment(value: datetime | None) -> str:
    return "" if value is None else value.strftime("%Y-%m-%d %H:%M")


def yes_no(value: bool) -> str:
    return "Yes" if value else "No"


def stage(value: str | None) -> str:
    return "" if value is None else STAGE_NAMES[value]


def words(value: str) -> str:
    """A status or type as the app shows it: "stage_change" is "Stage change"."""
    return value.replace("_", " ").capitalize()


# ---------- Columns (spec E3) ----------

Column = tuple[str, Callable[[dict], str]]


def column(heading: str, key: str, as_text: Callable[[Any], str] = text) -> Column:
    return heading, lambda record: as_text(record[key])


# Added by, Added on, Last changed by and Last changed on (spec 2.1b) end every file.
STAMPS = [
    column("Added by", "created_by_name"),
    column("Added on", "created_at", moment),
    column("Last changed by", "updated_by_name"),
    column("Last changed on", "updated_at", moment),
]

ORGANIZATION_COLUMNS = [
    column("ID", "id", number),
    column("Name", "name"),
    column("Website", "website"),
    column("Industry", "industry"),
    column("Notes", "notes"),
    column("Contacts", "contact_count", number),
    column("Deals", "deal_count", number),
    column("Open value", "open_value", number),
    *STAMPS,
]

CONTACT_COLUMNS = [
    column("ID", "id", number),
    column("Name", "name"),
    column("Email", "email"),
    column("Phone", "phone"),
    column("Job title", "job_title"),
    column("Status", "status", words),
    column("Organization", "organization_name"),
    column("Organization ID", "organization_id", number),
    *STAMPS,
]

DEAL_COLUMNS = [
    column("ID", "id", number),
    column("Name", "name"),
    column("Stage", "stage", stage),
    column("Value", "value", number),
    column("Probability", "probability", number),
    column("Close date", "close_date", day),
    column("Furthest stage", "furthest_stage", stage),
    column("Organization", "organization_name"),
    column("Organization ID", "organization_id", number),
    column("Main contact", "contact_name"),
    column("Main contact ID", "contact_id", number),
    *STAMPS,
]

ACTIVITY_COLUMNS = [
    column("ID", "id", number),
    column("Type", "type", words),
    column("Description", "description"),
    column("Date", "occurred_at", moment),
    column("Follow-up date", "follow_up_date", day),
    column("Done", "done", yes_no),
    column("Contact", "contact_name"),
    column("Contact ID", "contact_id", number),
    column("Deal", "deal_name"),
    column("Deal ID", "deal_id", number),
    column("Organization", "organization_name"),
    column("From stage", "from_stage", stage),
    column("To stage", "to_stage", stage),
    *STAMPS,
]

# ---------- Queries ----------


def deals_by_name(conn: Connection) -> list[dict]:
    """The deals list is in stage order; a file lists them by name like the others (spec E2)."""
    return sorted(deals.list_deals(conn), key=lambda d: (d["name"].lower(), d["id"]))


@dataclass(frozen=True)
class Kind:
    columns: list[Column]
    records: Callable[[Connection], list[dict]]


KINDS = {
    "organizations": Kind(ORGANIZATION_COLUMNS, organizations.list_organizations),
    "contacts": Kind(CONTACT_COLUMNS, contacts.list_contacts),
    "deals": Kind(DEAL_COLUMNS, deals_by_name),
    "activities": Kind(ACTIVITY_COLUMNS, activities.list_activities),
}


def records_by_id(conn: Connection, kind: Kind, ids: list[int]) -> list[dict]:
    """The records with these ids, in this order, leaving out any that have gone (spec A14)."""
    by_id = {record["id"]: record for record in kind.records(conn)}
    return [by_id[i] for i in ids if i in by_id]


# ---------- Files (spec E4) ----------


def csv_file(columns: list[Column], records: Iterable[dict]) -> bytes:
    """UTF-8 with a byte-order mark, so Excel reads accents right, and CRLF line ends."""
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\r\n")
    writer.writerow(heading for heading, _ in columns)
    for record in records:
        writer.writerow(value(record) for _, value in columns)
    return out.getvalue().encode("utf-8-sig")


def zip_file(conn: Connection) -> bytes:
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, kind in KINDS.items():
            archive.writestr(f"{name}.csv", csv_file(kind.columns, kind.records(conn)))
    return out.getvalue()


# ---------- Routes ----------


class ExportIn(BaseModel):
    ids: list[int]


router = APIRouter(prefix="/export", tags=["export"])


def download(content: bytes, media_type: str, extension: str, name: str) -> Response:
    filename = f"{name}-{clock.today().isoformat()}.{extension}"
    return Response(
        content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/{kind}")
def rows_route(kind: str, body: ExportIn, conn: db.Conn) -> Response:
    # Activities are only ever exported with the rest, in the .zip.
    if kind not in ("organizations", "contacts", "deals"):
        raise HTTPException(404, NOT_FOUND)
    spec = KINDS[kind]
    csv_bytes = csv_file(spec.columns, records_by_id(conn, spec, body.ids))
    return download(csv_bytes, "text/csv; charset=utf-8", "csv", f"accountable-{kind}")


@router.get("")
def all_route(conn: db.Conn) -> Response:
    return download(zip_file(conn), "application/zip", "zip", "accountable")
