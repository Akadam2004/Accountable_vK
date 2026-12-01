"""Organizations: the companies we do business with (spec 2.1, A1)."""

from datetime import date, datetime

from fastapi import APIRouter, HTTPException
from pydantic import MISSING, BaseModel
from sqlalchemy import case, delete, func, insert, select, update
from sqlalchemy.engine import Connection

from backend import db
from backend.crm import history
from backend.crm.fields import Name, Text, Website, search_name
from backend.crm.stages import OPEN_STAGES, STAGE_ORDER
from backend.sign_in import CurrentUser
from backend.users import User

NOT_FOUND = "That organization doesn't exist."

# ---------- Models ----------


class OrganizationIn(BaseModel):
    name: Name
    website: Website = None
    industry: Text = None
    notes: Text = None


class OrganizationPatch(BaseModel):
    version: int  # the version the edit started from (spec 2.1h)
    name: Name | MISSING = MISSING  # absent means unchanged; null is refused
    website: Website = None
    industry: Text = None
    notes: Text = None


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    created_by_name: str | None
    updated_by_name: str | None
    version: int
    contact_count: int = 0
    deal_count: int = 0
    open_value: int = 0


class OrganizationContact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: str


class OrganizationDeal(BaseModel):
    id: int
    name: str
    stage: str
    value: int
    probability: int
    close_date: date | None
    contact_id: int | None
    contact_name: str | None


class OrganizationDetail(OrganizationOut):
    contacts: list[OrganizationContact]
    deals: list[OrganizationDeal]


# ---------- Queries ----------

orgs = db.organizations
RECORD = history.Kind(orgs, "organization", NOT_FOUND)


def _counts():
    contacts = (
        select(db.contacts.c.organization_id, func.count().label("contact_count"))
        .group_by(db.contacts.c.organization_id)
        .subquery()
    )
    deals = (
        select(
            db.deals.c.organization_id,
            func.count().label("deal_count"),
            func.sum(case((db.deals.c.stage.in_(OPEN_STAGES), db.deals.c.value), else_=0)).label(
                "open_value"
            ),
        )
        .group_by(db.deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            orgs,
            func.coalesce(contacts.c.contact_count, 0).label("contact_count"),
            func.coalesce(deals.c.deal_count, 0).label("deal_count"),
            func.coalesce(deals.c.open_value, 0).label("open_value"),
        )
        .outerjoin(contacts, contacts.c.organization_id == orgs.c.id)
        .outerjoin(deals, deals.c.organization_id == orgs.c.id)
    )
    return history.with_people(query, orgs)


def list_organizations(conn: Connection) -> list[dict]:
    rows = conn.execute(_counts().order_by(func.lower(orgs.c.name), orgs.c.id))
    return [dict(r._mapping) for r in rows]


def exists(conn: Connection, organization_id: int) -> bool:
    return conn.execute(select(orgs.c.id).where(orgs.c.id == organization_id)).first() is not None


def get_organization(conn: Connection, organization_id: int) -> dict | None:
    row = conn.execute(_counts().where(orgs.c.id == organization_id)).first()
    if row is None:
        return None
    result = dict(row._mapping)
    c = db.contacts
    result["contacts"] = [
        dict(r._mapping)
        for r in conn.execute(
            select(c.c.id, c.c.name, c.c.email, c.c.phone, c.c.job_title, c.c.status)
            .where(c.c.organization_id == organization_id)
            .order_by(func.lower(c.c.name), c.c.id)
        )
    ]
    d = db.deals
    stage_order = case(STAGE_ORDER, value=d.c.stage)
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
                d.c.contact_id,
                c.c.name.label("contact_name"),
            )
            .outerjoin(c, c.c.id == d.c.contact_id)
            .where(d.c.organization_id == organization_id)
            .order_by(stage_order, d.c.position)
        )
    ]
    return result


def create_organization(conn: Connection, data: dict, user: User) -> dict:
    new_id = conn.execute(
        insert(orgs)
        .values(**data, name_lower=search_name(data["name"]), **history.added(user))
        .returning(orgs.c.id)
    ).scalar_one()
    return _found(get_organization(conn, new_id))


def update_organization(
    conn: Connection, organization_id: int, version: int, data: dict, user: User
) -> dict:
    history.check_version(conn, RECORD, organization_id, version)
    if "name" in data:
        data["name_lower"] = search_name(data["name"])
    conn.execute(
        update(orgs)
        .where(orgs.c.id == organization_id)
        .values(**data, **history.changed(orgs, user))
    )
    return _found(get_organization(conn, organization_id))


def delete_impact(conn: Connection, organization_id: int) -> dict:
    """Its contacts and deals are kept, with no organization (spec 2.3b)."""
    contacts = conn.execute(
        select(func.count())
        .select_from(db.contacts)
        .where(db.contacts.c.organization_id == organization_id)
    ).scalar_one()
    deals = conn.execute(
        select(func.count())
        .select_from(db.deals)
        .where(db.deals.c.organization_id == organization_id)
    ).scalar_one()
    return {"contacts": contacts, "deals": deals}


def delete_organization(conn: Connection, organization_id: int, version: int) -> None:
    history.check_version(conn, RECORD, organization_id, version)
    # ON DELETE SET NULL leaves its contacts and deals with no organization, and doesn't
    # count as a change to them (spec U7).
    conn.execute(delete(orgs).where(orgs.c.id == organization_id))


# ---------- Routes ----------

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _found(record: dict | None) -> dict:
    if record is None:
        raise HTTPException(404, NOT_FOUND)
    return record


@router.get("", response_model=list[OrganizationOut])
def list_route(conn: db.Conn):
    return list_organizations(conn)


@router.post("", response_model=OrganizationDetail, status_code=201)
def create_route(body: OrganizationIn, user: CurrentUser, conn: db.Conn):
    return create_organization(conn, body.model_dump(), user)


@router.get("/{organization_id}", response_model=OrganizationDetail)
def get_route(organization_id: int, conn: db.Conn):
    return _found(get_organization(conn, organization_id))


@router.patch("/{organization_id}", response_model=OrganizationDetail)
def update_route(organization_id: int, body: OrganizationPatch, user: CurrentUser, conn: db.Conn):
    data = body.model_dump(exclude_unset=True, exclude={"version"})
    return update_organization(conn, organization_id, body.version, data, user)


@router.get("/{organization_id}/delete-impact")
def delete_impact_route(organization_id: int, conn: db.Conn) -> dict:
    if not exists(conn, organization_id):
        raise HTTPException(404, NOT_FOUND)
    return delete_impact(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_route(organization_id: int, version: int, conn: db.Conn) -> None:
    delete_organization(conn, organization_id, version)
