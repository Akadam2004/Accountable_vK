"""Activities: notes, calls and emails on a contact or deal, and stage changes (spec 2.1, A5)."""

from datetime import date, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException
from pydantic import MISSING, AfterValidator, BaseModel, BeforeValidator
from sqlalchemy import delete, func, insert, select, update
from sqlalchemy.engine import Connection

from backend import clock, db, errors
from backend.crm import contacts as contacts_module
from backend.crm.fields import Description, local_datetime
from backend.crm.stages import stage_change_text

NOT_FOUND = "That activity doesn't exist."
STAGE_CHANGE_LOCKED = "Stage changes can't be edited or deleted. They go when the deal is deleted."
STAGE_CHANGE_REFUSED = "Stage changes are added by themselves when a deal changes stage."
NEEDS_A_LINK = "Link the activity to a contact, a deal or both."
DEAL_NOT_FOUND = "That deal doesn't exist."


def _type(value: Any) -> Any:
    if value == "stage_change":
        raise ValueError(STAGE_CHANGE_REFUSED)
    return value


ActivityType = Annotated[Literal["note", "call", "email"], BeforeValidator(_type)]
LocalDateTime = Annotated[datetime, AfterValidator(local_datetime)]

# ---------- Models ----------


class ActivityIn(BaseModel):
    type: ActivityType
    description: Description
    occurred_at: LocalDateTime
    follow_up_date: date | None = None
    done: bool = False
    contact_id: int | None = None
    deal_id: int | None = None


class ActivityPatch(BaseModel):
    type: ActivityType | MISSING = MISSING  # absent means unchanged; null is refused
    description: Description | MISSING = MISSING
    occurred_at: LocalDateTime | MISSING = MISSING
    follow_up_date: date | None = None
    done: bool | MISSING = MISSING
    contact_id: int | None = None
    deal_id: int | None = None


class ActivityOut(BaseModel):
    id: int
    type: str
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    organization_name: str | None
    from_stage: str | None
    to_stage: str | None
    created_at: datetime
    updated_at: datetime


# ---------- Queries ----------

acts = db.activities


def _with_names():
    c, d, o = db.contacts, db.deals, db.organizations
    deal_org = o.alias("deal_org")
    contact_org = o.alias("contact_org")
    return (
        select(
            acts,
            c.c.name.label("contact_name"),
            d.c.name.label("deal_name"),
            # The deal's organization, or the contact's when there's no deal.
            func.coalesce(deal_org.c.name, contact_org.c.name).label("organization_name"),
        )
        .outerjoin(c, c.c.id == acts.c.contact_id)
        .outerjoin(d, d.c.id == acts.c.deal_id)
        .outerjoin(deal_org, deal_org.c.id == d.c.organization_id)
        .outerjoin(contact_org, contact_org.c.id == c.c.organization_id)
    )


def _row(row) -> dict:
    return dict(row._mapping)


def newest_first():
    return (acts.c.occurred_at.desc(), acts.c.id.desc())


def list_activities(
    conn: Connection, contact_id: int | None = None, deal_id: int | None = None
) -> list[dict]:
    query = _with_names()
    if contact_id is not None:
        query = query.where(acts.c.contact_id == contact_id)
    if deal_id is not None:
        query = query.where(acts.c.deal_id == deal_id)
    return [_row(r) for r in conn.execute(query.order_by(*newest_first()))]


def get_activity(conn: Connection, activity_id: int) -> dict | None:
    row = conn.execute(_with_names().where(acts.c.id == activity_id)).first()
    return _row(row) if row else None


def _check_links(conn: Connection, contact_id: int | None, deal_id: int | None) -> None:
    if contact_id is None and deal_id is None:
        raise errors.field_error("contact_id", NEEDS_A_LINK)
    if contact_id is not None and not contacts_module.exists(conn, contact_id):
        raise errors.field_error("contact_id", contacts_module.NOT_FOUND)
    if (
        deal_id is not None
        and conn.execute(select(db.deals.c.id).where(db.deals.c.id == deal_id)).first() is None
    ):
        raise errors.field_error("deal_id", DEAL_NOT_FOUND)


def create_activity(conn: Connection, data: dict) -> dict:
    _check_links(conn, data.get("contact_id"), data.get("deal_id"))
    now = clock.now()
    new_id = conn.execute(
        insert(acts).values(**data, created_at=now, updated_at=now).returning(acts.c.id)
    ).scalar_one()
    return _found(get_activity(conn, new_id))


def add_stage_change(
    conn: Connection, deal_id: int, from_stage: str, to_stage: str, at: datetime
) -> None:
    """The "Moved from Proposal to Negotiation" entry, linked only to the deal (spec 2.2.4)."""
    conn.execute(
        insert(acts).values(
            type="stage_change",
            description=stage_change_text(from_stage, to_stage),
            occurred_at=at,
            contact_id=None,
            deal_id=deal_id,
            from_stage=from_stage,
            to_stage=to_stage,
            created_at=at,
            updated_at=at,
        )
    )


def _editable(conn: Connection, activity_id: int) -> dict:
    row = conn.execute(select(acts).where(acts.c.id == activity_id)).first()
    if row is None:
        raise HTTPException(404, NOT_FOUND)
    if row.type == "stage_change":
        raise HTTPException(409, STAGE_CHANGE_LOCKED)
    return dict(row._mapping)


def update_activity(conn: Connection, activity_id: int, data: dict) -> dict:
    current = _editable(conn, activity_id)
    merged = {**current, **data}
    _check_links(conn, merged["contact_id"], merged["deal_id"])
    conn.execute(
        update(acts).where(acts.c.id == activity_id).values(**data, updated_at=clock.now())
    )
    return _found(get_activity(conn, activity_id))


def delete_activity(conn: Connection, activity_id: int) -> None:
    _editable(conn, activity_id)
    conn.execute(delete(acts).where(acts.c.id == activity_id))


# ---------- Routes ----------

router = APIRouter(prefix="/activities", tags=["activities"])


def _found(record: dict | None) -> dict:
    if record is None:
        raise HTTPException(404, NOT_FOUND)
    return record


@router.get("", response_model=list[ActivityOut])
def list_route(conn: db.Conn, contact_id: int | None = None, deal_id: int | None = None):
    return list_activities(conn, contact_id=contact_id, deal_id=deal_id)


@router.post("", response_model=ActivityOut, status_code=201)
def create_route(body: ActivityIn, conn: db.Conn):
    return create_activity(conn, body.model_dump())


@router.get("/{activity_id}", response_model=ActivityOut)
def get_route(activity_id: int, conn: db.Conn):
    return _found(get_activity(conn, activity_id))


@router.patch("/{activity_id}", response_model=ActivityOut)
def update_route(activity_id: int, body: ActivityPatch, conn: db.Conn):
    return update_activity(conn, activity_id, body.model_dump(exclude_unset=True))


@router.get("/{activity_id}/delete-impact")
def delete_impact_route(activity_id: int, conn: db.Conn) -> dict:
    _editable(conn, activity_id)
    return {}


@router.delete("/{activity_id}", status_code=204)
def delete_route(activity_id: int, conn: db.Conn) -> None:
    delete_activity(conn, activity_id)
