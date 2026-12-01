"""Search: any organization, contact or deal by part of its name (spec 2.9, A12)."""

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import Select, Table, case, func, select
from sqlalchemy.engine import Connection

from backend import db
from backend.crm.fields import search_name

# Each group shows up to this many, and says how many match in all (spec S2).
PER_KIND = 5

# ---------- Models ----------


class OrganizationResult(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactResult(BaseModel):
    id: int
    name: str
    organization_name: str | None


class DealResult(BaseModel):
    id: int
    name: str
    organization_name: str | None
    stage: str


class OrganizationGroup(BaseModel):
    total: int
    results: list[OrganizationResult]


class ContactGroup(BaseModel):
    total: int
    results: list[ContactResult]


class DealGroup(BaseModel):
    total: int
    results: list[DealResult]


class SearchOut(BaseModel):
    organizations: OrganizationGroup
    contacts: ContactGroup
    deals: DealGroup


# ---------- Queries ----------


def _group(conn: Connection, table: Table, query: Select, typed: str) -> dict:
    """Up to PER_KIND matches, names that start with what's typed first, then the rest, each
    alphabetical (S2). `autoescape` makes `%` and `_` match only themselves (S6)."""
    matches = table.c.name_lower.contains(typed, autoescape=True)
    starts = case((table.c.name_lower.startswith(typed, autoescape=True), 0), else_=1)
    total = conn.execute(select(func.count()).select_from(table).where(matches)).scalar_one()
    rows = conn.execute(
        query.where(matches).order_by(starts, table.c.name_lower, table.c.id).limit(PER_KIND)
    )
    return {"total": total, "results": [dict(row._mapping) for row in rows]}


def search(conn: Connection, q: str) -> dict:
    """What's typed is trimmed and lower-cased as names are when saved (S6, C20)."""
    typed = search_name(q.strip())
    if not typed:
        empty = {"total": 0, "results": []}
        return {"organizations": empty, "contacts": empty, "deals": empty}

    orgs, contacts, deals = db.organizations, db.contacts, db.deals
    return {
        "organizations": _group(conn, orgs, select(orgs.c.id, orgs.c.name, orgs.c.industry), typed),
        "contacts": _group(
            conn,
            contacts,
            select(
                contacts.c.id, contacts.c.name, orgs.c.name.label("organization_name")
            ).select_from(contacts.outerjoin(orgs, contacts.c.organization_id == orgs.c.id)),
            typed,
        ),
        "deals": _group(
            conn,
            deals,
            select(
                deals.c.id, deals.c.name, orgs.c.name.label("organization_name"), deals.c.stage
            ).select_from(deals.outerjoin(orgs, deals.c.organization_id == orgs.c.id)),
            typed,
        ),
    }


# ---------- Routes ----------

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchOut)
def search_route(conn: db.Conn, q: str = ""):
    return search(conn, q)
