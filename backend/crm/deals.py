"""Deals: the potential sales, and moving them on the pipeline (spec 2.1, 2.2, A3, A4)."""

from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import MISSING, BaseModel
from sqlalchemy import and_, case, delete, func, insert, select, update
from sqlalchemy.engine import Connection

from backend import clock, db, errors
from backend.crm import activities, contacts, organizations, stages
from backend.crm.fields import Dollars, Name, Percent

NOT_FOUND = activities.DEAL_NOT_FOUND
CLOSED_AFTER_TODAY = "A won or lost deal can't close after today."
CLOSED_NEEDS_DATE = "A won or lost deal needs the day it closed."

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]

# ---------- Models ----------


class DealIn(BaseModel):
    name: Name
    stage: Stage
    value: Dollars
    probability: Percent = None
    close_date: date | None = None
    organization_id: int | None = None
    contact_id: int | None = None


class DealPatch(BaseModel):
    name: Name | MISSING = MISSING  # absent means unchanged; null is refused
    stage: Stage | MISSING = MISSING
    value: Dollars | MISSING = MISSING
    probability: Percent = None
    close_date: date | None = None
    organization_id: int | None = None
    contact_id: int | None = None


class MoveIn(BaseModel):
    stage: Stage
    index: int


class DealOut(BaseModel):
    id: int
    name: str
    stage: str
    value: int
    probability: int
    close_date: date | None
    position: int
    furthest_stage: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    created_at: datetime
    updated_at: datetime


class LinkedOrganization(BaseModel):
    id: int
    name: str


class LinkedContact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None


class DealDetail(DealOut):
    organization: LinkedOrganization | None
    contact: LinkedContact | None


# ---------- Queries ----------

deals = db.deals


def stage_order():
    return case(stages.STAGE_ORDER, value=deals.c.stage)


def _with_names():
    c, o = db.contacts, db.organizations
    return (
        select(deals, o.c.name.label("organization_name"), c.c.name.label("contact_name"))
        .outerjoin(o, o.c.id == deals.c.organization_id)
        .outerjoin(c, c.c.id == deals.c.contact_id)
    )


def list_deals(conn: Connection) -> list[dict]:
    """In stage order, then their place in the column."""
    rows = conn.execute(_with_names().order_by(stage_order(), deals.c.position, deals.c.id))
    return [dict(r._mapping) for r in rows]


def _row(conn: Connection, deal_id: int):
    return conn.execute(select(deals).where(deals.c.id == deal_id)).first()


def get_deal(conn: Connection, deal_id: int) -> dict | None:
    row = conn.execute(_with_names().where(deals.c.id == deal_id)).first()
    if row is None:
        return None
    result = dict(row._mapping)
    result["organization"] = (
        {"id": result["organization_id"], "name": result["organization_name"]}
        if result["organization_id"]
        else None
    )
    result["contact"] = None
    if result["contact_id"]:
        c = db.contacts
        contact = conn.execute(
            select(c.c.id, c.c.name, c.c.email, c.c.phone).where(c.c.id == result["contact_id"])
        ).first()
        result["contact"] = dict(contact._mapping) if contact else None
    return result


def _column(conn: Connection, stage: str, leave_out: int | None = None) -> list[int]:
    query = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    return [i for i in conn.execute(query).scalars() if i != leave_out]


def _number(conn: Connection, column_ids: list[int]) -> None:
    """Positions 0, 1, 2 and so on, in the order given."""
    for position, deal_id in enumerate(column_ids):
        conn.execute(
            update(deals)
            .where(and_(deals.c.id == deal_id, deals.c.position != position))
            .values(position=position)
        )


def _check_links(conn: Connection, data: dict) -> None:
    organization_id = data.get("organization_id")
    if organization_id is not None and not organizations.exists(conn, organization_id):
        raise errors.field_error("organization_id", organizations.NOT_FOUND)
    contact_id = data.get("contact_id")
    if contact_id is not None and not contacts.exists(conn, contact_id):
        raise errors.field_error("contact_id", contacts.NOT_FOUND)


def _check_close_date(stage: str, close_date: date | None) -> None:
    """A won or lost deal's date is the day it closed, so it must be there and can't be
    after today (spec 2.1g). Without this, a deal won with no date, or "next week", would
    be missing from the dashboard's revenue."""
    if stage not in stages.CLOSED_STAGES:
        return
    if close_date is None:
        raise errors.field_error("close_date", CLOSED_NEEDS_DATE)
    if close_date > clock.today():
        raise errors.field_error("close_date", CLOSED_AFTER_TODAY)


def create_deal(conn: Connection, data: dict) -> dict:
    """A new deal goes at the bottom of its column, with its stage's probability unless
    one was sent, and today's close date when it's created at Won or Lost with none sent.
    Creating a deal isn't a stage change, so it adds no entry (spec 2.2.6)."""
    _check_links(conn, data)
    stage = data["stage"]
    if data.get("probability") is None:
        data["probability"] = stages.DEFAULT_PROBABILITY[stage]
    if stage in stages.CLOSED_STAGES and data.get("close_date") is None:
        data["close_date"] = clock.today()
    _check_close_date(stage, data["close_date"])
    now = clock.now()
    new_id = conn.execute(
        insert(deals)
        .values(
            **data,
            position=len(_column(conn, stage)),
            furthest_stage=stages.initial_furthest(stage),
            created_at=now,
            updated_at=now,
        )
        .returning(deals.c.id)
    ).scalar_one()
    return _found(get_deal(conn, new_id))


def update_deal(conn: Connection, deal_id: int, data: dict) -> dict | None:
    """Applies the stage rules to the fields that were sent (spec 2.2). A deal that
    changes stage goes to the bottom of its new column."""
    deal = _row(conn, deal_id)
    if deal is None:
        return None
    _check_links(conn, data)
    sent = set(data)
    if "probability" in data and data["probability"] is None:
        # Left blank: the stage's usual probability.
        data["probability"] = stages.DEFAULT_PROBABILITY[data.get("stage", deal.stage)]
        sent.discard("probability")

    fields = dict(data)
    new_stage = data.get("stage", deal.stage)
    now = clock.now()
    entry = None
    if new_stage != deal.stage:
        changes, entry = stages.stage_change(deal._mapping, new_stage, clock.today(), sent)
        fields.update(changes)
        fields["position"] = len(_column(conn, new_stage))
    # Checked before anything is written. Only when the stage or date is sent, so an
    # unrelated edit isn't refused.
    if "stage" in data or "close_date" in data:
        _check_close_date(new_stage, fields.get("close_date", deal.close_date))
    if entry:
        activities.add_stage_change(conn, deal_id, *entry, at=now)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**fields, updated_at=now))
    if new_stage != deal.stage:
        _number(conn, _column(conn, deal.stage))
    return get_deal(conn, deal_id)


def move_deal(conn: Connection, deal_id: int, stage: str, index: int) -> dict | None:
    """A pipeline move to `index` in `stage`'s column (spec A4). Both columns are
    renumbered, and a change of stage applies the stage rules and adds the entry."""
    deal = _row(conn, deal_id)
    if deal is None:
        return None
    now = clock.now()
    fields: dict = {"updated_at": now}
    if stage != deal.stage:
        changes, entry = stages.stage_change(deal._mapping, stage, clock.today(), set())
        fields.update(changes)
        if entry:
            activities.add_stage_change(conn, deal_id, *entry, at=now)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**fields))
    _number(conn, stages.place(_column(conn, stage, leave_out=deal_id), deal_id, index))
    if stage != deal.stage:
        _number(conn, _column(conn, deal.stage))
    return get_deal(conn, deal_id)


def _only_linked_here(deal_id: int):
    a = db.activities
    return and_(a.c.deal_id == deal_id, a.c.contact_id.is_(None))


def delete_impact(conn: Connection, deal_id: int) -> dict:
    """Spec 2.3d: activities linked only to the deal go, including its stage changes;
    those also linked to a contact stay with the contact."""
    a = db.activities

    def count(where) -> int:
        return conn.execute(select(func.count()).select_from(a).where(where)).scalar_one()

    return {
        "activities_deleted": count(and_(_only_linked_here(deal_id), a.c.type != "stage_change")),
        "stage_changes": count(and_(a.c.deal_id == deal_id, a.c.type == "stage_change")),
        "activities_kept": count(and_(a.c.deal_id == deal_id, a.c.contact_id.is_not(None))),
    }


def delete_deal(conn: Connection, deal_id: int) -> bool:
    deal = _row(conn, deal_id)
    if deal is None:
        return False
    # First the activities that would be left with no link, then the deal.
    # ON DELETE SET NULL unlinks the rest.
    conn.execute(delete(db.activities).where(_only_linked_here(deal_id)))
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    _number(conn, _column(conn, deal.stage))
    return True


# ---------- Routes ----------

router = APIRouter(prefix="/deals", tags=["deals"])


def _found(record: dict | None) -> dict:
    if record is None:
        raise HTTPException(404, NOT_FOUND)
    return record


@router.get("", response_model=list[DealOut])
def list_route(conn: db.Conn):
    return list_deals(conn)


@router.post("", response_model=DealDetail, status_code=201)
def create_route(body: DealIn, conn: db.Conn):
    return create_deal(conn, body.model_dump())


@router.get("/{deal_id}", response_model=DealDetail)
def get_route(deal_id: int, conn: db.Conn):
    return _found(get_deal(conn, deal_id))


@router.patch("/{deal_id}", response_model=DealDetail)
def update_route(deal_id: int, body: DealPatch, conn: db.Conn):
    return _found(update_deal(conn, deal_id, body.model_dump(exclude_unset=True)))


@router.post("/{deal_id}/move", response_model=DealDetail)
def move_route(deal_id: int, body: MoveIn, conn: db.Conn):
    return _found(move_deal(conn, deal_id, body.stage, body.index))


@router.get("/{deal_id}/delete-impact")
def delete_impact_route(deal_id: int, conn: db.Conn) -> dict:
    if _row(conn, deal_id) is None:
        raise HTTPException(404, NOT_FOUND)
    return delete_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_route(deal_id: int, conn: db.Conn) -> None:
    if not delete_deal(conn, deal_id):
        raise HTTPException(404, NOT_FOUND)
