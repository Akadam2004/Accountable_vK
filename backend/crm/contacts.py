"""Contacts: the people we deal with, including leads and customers (spec 2.1, A2)."""

from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import MISSING, BaseModel
from sqlalchemy import and_, case, delete, func, insert, select, update
from sqlalchemy.engine import Connection

from backend import clock, db, errors
from backend.crm import organizations
from backend.crm.fields import Email, Name, Text
from backend.crm.stages import STAGE_ORDER

NOT_FOUND = "That contact doesn't exist."

Status = Literal["lead", "qualified", "customer"]

# ---------- Models ----------


class ContactIn(BaseModel):
    name: Name
    email: Email = None
    phone: Text = None
    job_title: Text = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactPatch(BaseModel):
    name: Name | MISSING = MISSING  # absent means unchanged; null is refused
    email: Email = None
    phone: Text = None
    job_title: Text = None
    organization_id: int | None = None
    status: Status | MISSING = MISSING


class ContactOut(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: str
    created_at: datetime
    updated_at: datetime


class LinkedOrganization(BaseModel):
    id: int
    name: str


class ContactDeal(BaseModel):
    id: int
    name: str
    stage: str
    value: int
    probability: int
    close_date: date | None
    organization_id: int | None
    organization_name: str | None


class ContactDetail(ContactOut):
    organization: LinkedOrganization | None
    deals: list[ContactDeal]


# ---------- Queries ----------

contacts = db.contacts
orgs = db.organizations


def _with_names():
    return select(contacts, orgs.c.name.label("organization_name")).outerjoin(
        orgs, orgs.c.id == contacts.c.organization_id
    )


def list_contacts(conn: Connection) -> list[dict]:
    rows = conn.execute(_with_names().order_by(func.lower(contacts.c.name), contacts.c.id))
    return [dict(r._mapping) for r in rows]


def exists(conn: Connection, contact_id: int) -> bool:
    return (
        conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is not None
    )


def get_contact(conn: Connection, contact_id: int) -> dict | None:
    row = conn.execute(_with_names().where(contacts.c.id == contact_id)).first()
    if row is None:
        return None
    result = dict(row._mapping)
    result["organization"] = (
        {"id": result["organization_id"], "name": result["organization_name"]}
        if result["organization_id"]
        else None
    )
    d = db.deals
    result["deals"] = [
        dict(r._mapping)
        for r in conn.execute(
            select(
                d.c.id,
                d.c.name,
                d.c.stage,
                d.c.value,
                d.c.probability,
                d.c.close_date,
                d.c.organization_id,
                orgs.c.name.label("organization_name"),
            )
            .outerjoin(orgs, orgs.c.id == d.c.organization_id)
            .where(d.c.contact_id == contact_id)
            .order_by(case(STAGE_ORDER, value=d.c.stage), d.c.position)
        )
    ]
    return result


def _check_links(conn: Connection, data: dict) -> None:
    organization_id = data.get("organization_id")
    if organization_id is not None and not organizations.exists(conn, organization_id):
        raise errors.field_error("organization_id", organizations.NOT_FOUND)


def create_contact(conn: Connection, data: dict) -> dict:
    _check_links(conn, data)
    now = clock.now()
    new_id = conn.execute(
        insert(contacts).values(**data, created_at=now, updated_at=now).returning(contacts.c.id)
    ).scalar_one()
    return _found(get_contact(conn, new_id))


def update_contact(conn: Connection, contact_id: int, data: dict) -> dict | None:
    if not exists(conn, contact_id):
        return None
    _check_links(conn, data)
    conn.execute(
        update(contacts).where(contacts.c.id == contact_id).values(**data, updated_at=clock.now())
    )
    return get_contact(conn, contact_id)


def _only_linked_here(contact_id: int):
    a = db.activities
    return and_(a.c.contact_id == contact_id, a.c.deal_id.is_(None))


def delete_impact(conn: Connection, contact_id: int) -> dict:
    """Spec 2.3c: activities linked only to the contact go; those also linked to a deal
    stay with the deal; deals they're the main contact for stay, with no main contact."""
    a = db.activities

    def count(where) -> int:
        return conn.execute(select(func.count()).select_from(a).where(where)).scalar_one()

    deals = conn.execute(
        select(func.count()).select_from(db.deals).where(db.deals.c.contact_id == contact_id)
    ).scalar_one()
    return {
        "activities_deleted": count(_only_linked_here(contact_id)),
        "activities_kept": count(and_(a.c.contact_id == contact_id, a.c.deal_id.is_not(None))),
        "deals": deals,
    }


def delete_contact(conn: Connection, contact_id: int) -> bool:
    if not exists(conn, contact_id):
        return False
    # First the activities that would be left with no link, then the contact.
    # ON DELETE SET NULL unlinks the rest.
    conn.execute(delete(db.activities).where(_only_linked_here(contact_id)))
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return True


# ---------- Routes ----------

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _found(record: dict | None) -> dict:
    if record is None:
        raise HTTPException(404, NOT_FOUND)
    return record


@router.get("", response_model=list[ContactOut])
def list_route(conn: db.Conn):
    return list_contacts(conn)


@router.post("", response_model=ContactDetail, status_code=201)
def create_route(body: ContactIn, conn: db.Conn):
    return create_contact(conn, body.model_dump())


@router.get("/{contact_id}", response_model=ContactDetail)
def get_route(contact_id: int, conn: db.Conn):
    return _found(get_contact(conn, contact_id))


@router.patch("/{contact_id}", response_model=ContactDetail)
def update_route(contact_id: int, body: ContactPatch, conn: db.Conn):
    return _found(update_contact(conn, contact_id, body.model_dump(exclude_unset=True)))


@router.get("/{contact_id}/delete-impact")
def delete_impact_route(contact_id: int, conn: db.Conn) -> dict:
    if not exists(conn, contact_id):
        raise HTTPException(404, NOT_FOUND)
    return delete_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_route(contact_id: int, conn: db.Conn) -> None:
    if not delete_contact(conn, contact_id):
        raise HTTPException(404, NOT_FOUND)
