import csv
import io
import zipfile

import pytest

from backend.crm import export
from backend.tests.helpers import edit

ORGANIZATION_HEADINGS = [
    "ID",
    "Name",
    "Website",
    "Industry",
    "Notes",
    "Contacts",
    "Deals",
    "Open value",
]
CONTACT_HEADINGS = [
    "ID",
    "Name",
    "Email",
    "Phone",
    "Job title",
    "Status",
    "Organization",
    "Organization ID",
]
DEAL_HEADINGS = [
    "ID",
    "Name",
    "Stage",
    "Value",
    "Probability",
    "Close date",
    "Furthest stage",
    "Organization",
    "Organization ID",
    "Main contact",
    "Main contact ID",
]
ACTIVITY_HEADINGS = [
    "ID",
    "Type",
    "Description",
    "Date",
    "Follow-up date",
    "Done",
    "Contact",
    "Contact ID",
    "Deal",
    "Deal ID",
    "Organization",
    "From stage",
    "To stage",
]
STAMP_HEADINGS = ["Added by", "Added on", "Last changed by", "Last changed on"]


def table(content: bytes) -> list[list[str]]:
    return list(csv.reader(io.StringIO(content.decode("utf-8-sig"), newline="")))


def records(content: bytes) -> list[dict[str, str]]:
    headings, *rows = table(content)
    return [dict(zip(headings, row, strict=True)) for row in rows]


def export_rows(client, kind: str, ids: list[int]):
    return client.post(f"/api/export/{kind}", json={"ids": ids})


def test_each_kind_has_its_headings_in_order_then_the_stamps(client):
    for kind, headings in [
        ("organizations", ORGANIZATION_HEADINGS),
        ("contacts", CONTACT_HEADINGS),
        ("deals", DEAL_HEADINGS),
    ]:
        response = export_rows(client, kind, [])
        assert table(response.content) == [[*headings, *STAMP_HEADINGS]], kind
    archive = zipfile.ZipFile(io.BytesIO(client.get("/api/export").content))
    assert table(archive.read("activities.csv")) == [[*ACTIVITY_HEADINGS, *STAMP_HEADINGS]]


def test_ids_come_out_in_the_order_sent_and_gone_ones_are_skipped(client, make_contact):
    first = make_contact(name="Ada")
    second = make_contact(name="Bo")
    third = make_contact(name="Cy")
    response = export_rows(client, "contacts", [third["id"], 9999, first["id"], second["id"]])
    assert [r["Name"] for r in records(response.content)] == ["Cy", "Ada", "Bo"]


def test_an_unknown_kind_is_404(client):
    assert export_rows(client, "activities", []).status_code == 404
    assert export_rows(client, "teams", []).status_code == 404


def test_the_file_starts_with_a_byte_order_mark_and_ends_lines_with_crlf(client, make_contact):
    contact = make_contact(name="Zoë Müller")
    response = export_rows(client, "contacts", [contact["id"]])
    assert response.content.startswith(b"\xef\xbb\xbf")
    assert response.content.count(b"\r\n") == 2
    assert response.content.endswith(b"\r\n")
    assert records(response.content)[0]["Name"] == "Zoë Müller"
    assert response.headers["content-type"] == "text/csv; charset=utf-8"


def test_a_value_with_a_comma_a_quote_or_a_line_break_survives(client, make_org):
    org = make_org(name='Smith, "Jones" & Co', notes="Line one\nLine two")
    [row] = records(export_rows(client, "organizations", [org["id"]]).content)
    assert row["Name"] == 'Smith, "Jones" & Co'
    assert row["Notes"] == "Line one\nLine two"


@pytest.mark.parametrize("start", ["=", "+", "-", "@"])
def test_text_that_starts_a_formula_is_written_as_text(client, make_org, start):
    org = make_org(name=f"{start}SUM(A1)", notes=f"{start}cmd")
    [row] = records(export_rows(client, "organizations", [org["id"]]).content)
    assert row["Name"] == f"'{start}SUM(A1)"
    assert row["Notes"] == f"'{start}cmd"


def test_those_characters_later_on_leave_text_alone(client, make_org):
    org = make_org(name="A=B + C - D @ E")
    [row] = records(export_rows(client, "organizations", [org["id"]]).content)
    assert row["Name"] == "A=B + C - D @ E"


def test_a_phone_number_starting_with_plus_is_text_and_numbers_are_left_alone(
    client, make_contact, make_deal
):
    contact = make_contact(phone="+44 20 7946 0000")
    deal = make_deal(value=125000)
    [contact_row] = records(export_rows(client, "contacts", [contact["id"]]).content)
    [deal_row] = records(export_rows(client, "deals", [deal["id"]]).content)
    assert contact_row["Phone"] == "'+44 20 7946 0000"
    assert deal_row["Value"] == "125000"


def test_organizations_carry_their_counts_and_open_value(client, make_org, make_contact, make_deal):
    org = make_org(website="northwind.com", industry="Logistics")
    make_contact(organization_id=org["id"])
    make_deal(organization_id=org["id"], value=125000)
    make_deal(organization_id=org["id"], stage="won", value=50000)
    [row] = records(export_rows(client, "organizations", [org["id"]]).content)
    assert row["ID"] == str(org["id"])
    assert (row["Website"], row["Industry"]) == ("northwind.com", "Logistics")
    assert (row["Contacts"], row["Deals"], row["Open value"]) == ("1", "2", "125000")


def test_contacts_show_status_in_words_and_their_organization_by_name_and_id(
    client, make_org, make_contact
):
    org = make_org()
    contact = make_contact(organization_id=org["id"], status="qualified", job_title="CFO")
    loose = make_contact(name="Loose End")
    rows = records(export_rows(client, "contacts", [contact["id"], loose["id"]]).content)
    assert rows[0]["Status"] == "Qualified"
    assert rows[0]["Job title"] == "CFO"
    assert (rows[0]["Organization"], rows[0]["Organization ID"]) == (
        "Northwind Ltd",
        str(org["id"]),
    )
    assert (rows[1]["Organization"], rows[1]["Organization ID"]) == ("", "")


def test_deals_show_stages_in_words_and_amounts_probabilities_and_dates_plainly(
    client, make_org, make_contact, make_deal
):
    org = make_org()
    contact = make_contact(organization_id=org["id"])
    deal = make_deal(
        stage="negotiation",
        value=48500,
        probability=75,
        close_date="2026-03-12",
        organization_id=org["id"],
        contact_id=contact["id"],
    )
    [row] = records(export_rows(client, "deals", [deal["id"]]).content)
    assert row["Stage"] == "Negotiation"
    assert row["Furthest stage"] == "Negotiation"
    assert (row["Value"], row["Probability"], row["Close date"]) == ("48500", "75", "2026-03-12")
    assert (row["Organization"], row["Organization ID"]) == ("Northwind Ltd", str(org["id"]))
    assert (row["Main contact"], row["Main contact ID"]) == ("Grace Liu", str(contact["id"]))


def test_a_deal_with_no_close_date_or_contact_leaves_those_empty(client, make_deal):
    deal = make_deal()
    [row] = records(export_rows(client, "deals", [deal["id"]]).content)
    assert (row["Close date"], row["Main contact"], row["Main contact ID"]) == ("", "", "")


def test_who_added_and_changed_a_record_with_times_in_the_teams_time(
    client, client_as, fixed_today, make_contact
):
    contact = make_contact()
    jordan = client_as("Jordan Blake", "jordan.blake@example.com")
    assert edit(jordan, f"/api/contacts/{contact['id']}", {"job_title": "CEO"}).status_code == 200
    [row] = records(export_rows(client, "contacts", [contact["id"]]).content)
    assert row["Added by"] == "Alex Morgan"
    assert row["Added on"] == "2026-11-30 12:00"
    assert row["Last changed by"] == "Jordan Blake"
    assert row["Last changed on"] == "2026-11-30 12:00"


def test_activities_in_words_with_both_links_and_done_as_yes_or_no(
    client, make_org, make_contact, make_deal, make_activity
):
    org = make_org()
    grace = make_contact(organization_id=org["id"])
    deal = make_deal(organization_id=org["id"], contact_id=grace["id"])
    make_activity(
        type="email",
        description="Sent the plan.",
        occurred_at="2026-03-12T09:12:00",
        follow_up_date="2026-03-19",
        done=True,
        contact_id=grace["id"],
        deal_id=deal["id"],
    )
    make_activity(contact_id=grace["id"], occurred_at="2026-01-01T08:00:00")
    archive = zipfile.ZipFile(io.BytesIO(client.get("/api/export").content))
    email, call = records(archive.read("activities.csv"))
    assert email["Type"] == "Email"
    assert (email["Date"], email["Follow-up date"], email["Done"]) == (
        "2026-03-12 09:12",
        "2026-03-19",
        "Yes",
    )
    assert (email["Contact"], email["Contact ID"]) == ("Grace Liu", str(grace["id"]))
    assert (email["Deal"], email["Deal ID"]) == ("Warehouse rollout", str(deal["id"]))
    assert email["Organization"] == "Northwind Ltd"
    assert (call["Done"], call["Follow-up date"], call["Deal"], call["Deal ID"]) == (
        "No",
        "",
        "",
        "",
    )


def test_the_zip_holds_four_files_with_every_record_in_order(
    client, make_org, make_contact, make_deal, make_activity
):
    make_org(name="beta"), make_org(name="Alpha")
    make_contact(name="Zed"), make_contact(name="Amy")
    make_deal(name="Second", stage="won"), make_deal(name="First", stage="lost")
    deal = make_deal(name="Moves")
    make_activity(deal_id=deal["id"], occurred_at="2026-01-01T08:00:00", description="Older")
    make_activity(deal_id=deal["id"], occurred_at="2026-02-01T08:00:00", description="Newer")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "qualified", "after_id": None})

    response = client.get("/api/export")
    assert response.headers["content-type"] == "application/zip"
    archive = zipfile.ZipFile(io.BytesIO(response.content))
    assert archive.namelist() == [
        "organizations.csv",
        "contacts.csv",
        "deals.csv",
        "activities.csv",
    ]

    def names(file: str) -> list[str]:
        return [r["Name"] for r in records(archive.read(file))]

    assert names("organizations.csv") == ["Alpha", "beta"]
    assert names("contacts.csv") == ["Amy", "Zed"]
    assert names("deals.csv") == ["First", "Moves", "Second"]
    activities = records(archive.read("activities.csv"))
    assert [a["Type"] for a in activities] == ["Stage change", "Note", "Note"]
    assert [a["Description"] for a in activities][1:] == ["Newer", "Older"]
    assert (activities[0]["From stage"], activities[0]["To stage"]) == ("New", "Qualified")
    assert archive.read("contacts.csv").startswith(b"\xef\xbb\xbf")


def test_files_are_named_with_the_teams_date(client, fixed_today):
    disposition = export_rows(client, "contacts", []).headers["content-disposition"]
    assert disposition == 'attachment; filename="accountable-contacts-2026-11-30.csv"'
    disposition = client.get("/api/export").headers["content-disposition"]
    assert disposition == 'attachment; filename="accountable-2026-11-30.zip"'


@pytest.mark.parametrize("start", ["\t", "\r"])
def test_a_tab_or_carriage_return_first_is_guarded_too(start):
    # The API trims these off what's typed, so they only reach the guard from older data.
    assert export.text(f"{start}x") == f"'{start}x"


def test_text_leaves_empty_values_empty():
    assert export.text(None) == ""
    assert export.text("") == ""
