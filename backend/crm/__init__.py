"""The CRM: organizations, contacts, deals, activities and the dashboard."""

from fastapi import APIRouter

from backend.crm import activities, contacts, dashboard, deals, export, organizations, search

# The CRM's routers, which `main.py` includes under /api.
routers: list[APIRouter] = [
    organizations.router,
    contacts.router,
    deals.router,
    activities.router,
    dashboard.router,
    search.router,
    export.router,
]
