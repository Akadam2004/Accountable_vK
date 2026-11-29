"""The fixed sample records, from `docs/mockups/shared/data.js`.

Dates are written as they fall on the mockup's day, Monday 30 November 2026.
`seed.py` moves them relative to the day the seed runs:

- won and lost close dates keep their months-ago and day of the month;
- everything else keeps its offset in days from 30 November 2026.
"""

from datetime import date

MOCKUP_TODAY = date(2026, 11, 30)

# (name, industry, website, notes)
ORGANIZATIONS = [
    ("Harbor Logistics", "Logistics", "harborlogistics.com", "Regional freight and last-mile delivery. 40 drivers."),
    ("Pinecrest Dental", "Healthcare", "pinecrestdental.com", "Three practices. Hannah runs the front desk systems."),
    ("Alder & Finch", "Marketing", "alderandfinch.co", "Brand and design studio."),
    ("Quayside Foods", "Food and drink", "quaysidefoods.com", "Wholesale seafood and chilled foods."),
    ("Brightwell Schools", "Education", "brightwellschools.org", "A trust of six primary schools."),
    ("Ostrander Labs", "Life sciences", "ostranderlabs.com", "Contract research lab. Part of a larger group."),
    ("Northwind Ltd", "Wholesale", "northwind.com", "Two warehouses. Long-standing customer."),
    ("Kestrel Energy", "Energy", "kestrelenergy.com", "Wind farm maintenance."),
    ("Marlow Hotels", "Hospitality", "marlowhotels.com", "Five boutique hotels."),
    ("Tidewater Clinics", "Healthcare", "tidewaterclinics.com", "Physiotherapy and sports medicine."),
    ("Granite Peak Outdoor", "Retail", "granitepeak.com", "Outdoor gear, online and in four stores."),
    ("Copperline Media", "Media", "copperline.media", "Podcasts and digital advertising."),
    ("Redfern Architects", "Architecture", "redfern-architects.com", "Four studios."),
    ("Bluehaven Insurance", "Financial services", "bluehaveninsurance.com", None),
    ("Larkspur Retail", "Retail", "larkspurretail.com", "Fourteen homeware stores."),
    ("Summit Health Group", "Healthcare", "summithealth.org", "Largest customer. Renewal due in the spring."),
    ("Vantage Freight", "Logistics", "vantagefreight.com", "Depots in Denver and Salt Lake City."),
    ("Elmstead Bank", "Financial services", "elmsteadbank.com", "Community bank with twelve branches."),
    ("Fairmont Legal", "Legal", "fairmontlegal.com", None),
    ("Westbrook Council", "Government", "westbrook.gov", "City council. Buys through public tenders."),
]

# (name, organization or None, job title, status, phone)
CONTACTS = [
    # The mockup's twenty, one at each organization.
    ("Owen Clarke", "Harbor Logistics", "Operations Director", "customer", "(415) 555-0101"),
    ("Hannah Moss", "Pinecrest Dental", "Practice Owner", "qualified", "(415) 555-0102"),
    ("Isla Finch", "Alder & Finch", "Co-founder", "customer", "(415) 555-0103"),
    ("Sofia Reyes", "Quayside Foods", "Finance Director", "qualified", "(415) 555-0104"),
    ("Daniel Osei", "Brightwell Schools", "Head of IT", "customer", "(415) 555-0105"),
    ("Mei Tanaka", "Ostrander Labs", "Lab Operations Manager", "qualified", "(415) 555-0106"),
    ("Grace Liu", "Northwind Ltd", "Head of Operations", "customer", "(415) 555-0107"),
    ("Arjun Mehta", "Kestrel Energy", "Engineering Manager", "customer", "(415) 555-0108"),
    ("Lena Ortiz", "Marlow Hotels", "General Manager", "qualified", "(415) 555-0109"),
    ("Ruth Adeyemi", "Tidewater Clinics", "Clinic Director", "customer", "(415) 555-0110"),
    ("Tom Becker", "Granite Peak Outdoor", "E-commerce Manager", "qualified", "(415) 555-0111"),
    ("Dana Whitfield", "Copperline Media", "Chief Executive", "customer", "(415) 555-0112"),
    ("Felix Grant", "Redfern Architects", "Studio Manager", "customer", "(415) 555-0113"),
    ("Mark Hollis", "Bluehaven Insurance", "Head of Claims", "customer", "(415) 555-0114"),
    ("Chloe Park", "Larkspur Retail", "Retail Operations Lead", "qualified", "(415) 555-0115"),
    ("Priya Nair", "Summit Health Group", "Chief Information Officer", "customer", "(415) 555-0116"),
    ("Raj Patel", "Vantage Freight", "Logistics Director", "customer", "(415) 555-0117"),
    ("James Whitaker", "Elmstead Bank", "Chief Risk Officer", "customer", "(415) 555-0118"),
    ("Nora Quinn", "Fairmont Legal", "Managing Partner", "customer", "(415) 555-0119"),
    ("Sam Doyle", "Westbrook Council", "Digital Services Manager", "customer", "(415) 555-0120"),
    # A second contact at sixteen of the organizations.
    ("Ben Carter", "Harbor Logistics", "Fleet Manager", "qualified", "(415) 555-0121"),
    ("Laura Kim", "Pinecrest Dental", "Practice Manager", "lead", "(415) 555-0122"),
    ("Marco Bianchi", "Quayside Foods", "Head of Procurement", "qualified", "(415) 555-0123"),
    ("Helen Ward", "Brightwell Schools", "Business Manager", "lead", "(415) 555-0124"),
    ("Peter Lang", "Northwind Ltd", "Warehouse Director", "qualified", "(415) 555-0125"),
    ("Zoe Fraser", "Kestrel Energy", "IT Manager", "lead", "(415) 555-0126"),
    ("Oliver Hughes", "Marlow Hotels", "Revenue Manager", "qualified", "(415) 555-0127"),
    ("Amara Okafor", "Tidewater Clinics", "Clinical Lead", "lead", "(415) 555-0128"),
    ("Jack Turner", "Copperline Media", "Finance Director", "qualified", "(415) 555-0129"),
    ("Emily Shaw", "Bluehaven Insurance", "Claims Analyst", "lead", "(415) 555-0130"),
    ("Noah Price", "Larkspur Retail", "Store Systems Lead", "lead", "(415) 555-0131"),
    ("Victoria Hale", "Summit Health Group", "Chief Operating Officer", "qualified", "(415) 555-0132"),
    ("Carlos Mendes", "Vantage Freight", "Fleet Manager", "lead", "(415) 555-0133"),
    ("Fiona Reid", "Elmstead Bank", "Head of Compliance", "qualified", "(415) 555-0134"),
    ("Hugo Bennett", "Fairmont Legal", "Office Manager", "lead", "(415) 555-0135"),
    ("Aisha Rahman", "Westbrook Council", "Procurement Officer", "lead", "(415) 555-0136"),
    # Four with no organization.
    ("Elena Vasquez", None, "Independent consultant", "lead", "(415) 555-0137"),
    ("Marcus Webb", None, "Freelance project manager", "lead", "(415) 555-0138"),
    ("Yuki Sato", None, "Procurement adviser", "lead", "(415) 555-0139"),
    ("Rosa Lindqvist", None, "Interim operations director", "lead", "(415) 555-0140"),
]

# Open deals, in the mockup's column order: (name, organization, contact, stage, value, close date)
OPEN_DEALS = [
    ("Fleet tracking pilot", "Harbor Logistics", "Owen Clarke", "new", 18000, "2027-01-29"),
    ("Practice suite", "Pinecrest Dental", "Hannah Moss", "new", 6500, "2027-02-12"),
    ("Brand audit", "Alder & Finch", "Isla Finch", "new", 9000, "2027-01-22"),
    ("Supplier portal", "Quayside Foods", "Sofia Reyes", "new", 24000, "2027-02-26"),
    ("Staff licences", "Brightwell Schools", "Daniel Osei", "new", 12000, "2027-03-15"),
    ("Data review", "Ostrander Labs", "Mei Tanaka", "new", 4500, "2027-02-05"),
    ("Warehouse rollout", "Northwind Ltd", "Grace Liu", "qualified", 42000, "2026-12-18"),
    ("Field service app", "Kestrel Energy", "Arjun Mehta", "qualified", 36000, "2027-01-14"),
    ("Booking integration", "Marlow Hotels", "Lena Ortiz", "qualified", 28000, "2026-11-20"),
    ("Patient intake", "Tidewater Clinics", "Ruth Adeyemi", "qualified", 15000, "2027-01-08"),
    ("Loyalty program", "Granite Peak Outdoor", "Tom Becker", "qualified", 19000, "2026-12-22"),
    ("Annual contract", "Copperline Media", "Dana Whitfield", "proposal", 64000, "2026-11-18"),
    ("Project tracking", "Redfern Architects", "Felix Grant", "proposal", 22000, "2026-12-11"),
    ("Claims dashboard", "Bluehaven Insurance", "Mark Hollis", "proposal", 48000, "2026-12-17"),
    ("POS upgrade", "Larkspur Retail", "Chloe Park", "proposal", 31000, "2026-12-23"),
    ("Enterprise licence", "Summit Health Group", "Priya Nair", "negotiation", 120000, "2026-12-10"),
    ("Route planning", "Vantage Freight", "Raj Patel", "negotiation", 55000, "2026-11-25"),
    ("Compliance module", "Elmstead Bank", "James Whitaker", "negotiation", 78000, "2026-12-15"),
]

# How many days before the mockup's day each open deal was created.
OPEN_CREATED_DAYS_AGO = {
    "Fleet tracking pilot": 7,
    "Practice suite": 16,
    "Brand audit": 12,
    "Supplier portal": 20,
    "Staff licences": 24,
    "Data review": 14,
    "Warehouse rollout": 48,
    "Field service app": 40,
    "Booking integration": 62,
    "Patient intake": 35,
    "Loyalty program": 30,
    "Annual contract": 95,
    "Project tracking": 70,
    "Claims dashboard": 80,
    "POS upgrade": 64,
    "Enterprise licence": 150,
    "Route planning": 120,
    "Compliance module": 110,
}

# Won deals, newest first: (name, organization, contact, value, close date)
WON_DEALS = [
    ("Driver app", "Harbor Logistics", "Owen Clarke", 34000, "2026-11-27"),
    ("Case portal", "Fairmont Legal", "Nora Quinn", 40000, "2026-11-18"),
    ("Permit tracker", "Westbrook Council", "Sam Doyle", 22000, "2026-11-09"),
    ("Broker portal", "Bluehaven Insurance", "Mark Hollis", 36000, "2026-10-28"),
    ("Website rebuild", "Alder & Finch", "Isla Finch", 30000, "2026-10-14"),
    ("Scheduling", "Tidewater Clinics", "Ruth Adeyemi", 22000, "2026-10-06"),
    ("Clinic pilot", "Summit Health Group", "Priya Nair", 45000, "2026-09-24"),
    ("Pilot", "Northwind Ltd", "Grace Liu", 29000, "2026-09-10"),
    ("Asset register", "Kestrel Energy", "Arjun Mehta", 34000, "2026-08-19"),
    ("Audit trail", "Elmstead Bank", "James Whitaker", 38000, "2026-07-29"),
    ("Inventory sync", "Quayside Foods", "Sofia Reyes", 23000, "2026-07-08"),
    ("Gift cards", "Larkspur Retail", "Chloe Park", 25000, "2026-06-26"),
    ("Document vault", "Redfern Architects", "Felix Grant", 32000, "2026-06-11"),
    ("Guest wifi portal", "Marlow Hotels", "Lena Ortiz", 18000, "2026-05-28"),
    ("Parent app", "Brightwell Schools", "Daniel Osei", 27000, "2026-05-15"),
    ("Online store", "Granite Peak Outdoor", "Tom Becker", 23000, "2026-05-04"),
    ("Yard sensors", "Vantage Freight", "Raj Patel", 29000, "2026-04-22"),
    ("Ad tracking", "Copperline Media", "Dana Whitfield", 30000, "2026-03-25"),
    ("Dispatch module", "Harbor Logistics", "Owen Clarke", 22000, "2026-03-06"),
    ("Staff rota", "Summit Health Group", "Priya Nair", 26000, "2026-02-20"),
    ("Records scan", "Westbrook Council", "Sam Doyle", 20000, "2026-02-05"),
    ("Billing review", "Fairmont Legal", "Nora Quinn", 21000, "2026-01-16"),
    ("Booking site", "Pinecrest Dental", "Hannah Moss", 14000, "2025-12-17"),
    ("Barcode labels", "Northwind Ltd", "Grace Liu", 24000, "2025-12-03"),
]

# Lost deals, newest first: (name, organization, contact, value, close date, furthest stage reached)
LOST_DEALS = [
    ("Imaging add-on", "Pinecrest Dental", "Hannah Moss", 8000, "2026-11-20", "new"),
    ("Podcast ads", "Copperline Media", "Dana Whitfield", 27000, "2026-10-30", "proposal"),
    ("Lab portal", "Ostrander Labs", "Mei Tanaka", 31000, "2026-10-12", "negotiation"),
    ("Timetabling", "Brightwell Schools", "Daniel Osei", 19000, "2026-09-17", "qualified"),
    ("Revenue tool", "Marlow Hotels", "Lena Ortiz", 42000, "2026-08-27", "negotiation"),
    ("Staff app", "Larkspur Retail", "Chloe Park", 16000, "2026-08-06", "new"),
    ("Drone survey", "Kestrel Energy", "Arjun Mehta", 38000, "2026-07-21", "proposal"),
    ("Telehealth", "Tidewater Clinics", "Ruth Adeyemi", 24000, "2026-06-23", "qualified"),
    ("Customs documents", "Vantage Freight", "Raj Patel", 21000, "2026-06-02", "new"),
    ("Rental booking", "Granite Peak Outdoor", "Tom Becker", 17000, "2026-05-13", "qualified"),
    ("Print portal", "Alder & Finch", "Isla Finch", 12000, "2026-04-24", "new"),
    ("3D viewer", "Redfern Architects", "Felix Grant", 26000, "2026-04-08", "proposal"),
    ("Recall tracker", "Quayside Foods", "Sofia Reyes", 33000, "2026-03-19", "negotiation"),
    ("Branch kiosks", "Elmstead Bank", "James Whitaker", 36000, "2026-02-23", "negotiation"),
    ("Quote widget", "Bluehaven Insurance", "Mark Hollis", 14000, "2026-02-09", "new"),
    ("Parking app", "Westbrook Council", "Sam Doyle", 22000, "2026-01-27", "qualified"),
    ("Patient survey", "Summit Health Group", "Priya Nair", 11000, "2025-12-15", "new"),
    ("Contract review", "Fairmont Legal", "Nora Quinn", 15000, "2025-12-04", "proposal"),
]

# Stage changes the mockup shows in recent activity, with their date and time.
# Driver app's falls on its close date, so only the time is given.
# (deal, from stage, to stage, days before the mockup's day or None, "HH:MM")
RECENT_STAGE_CHANGES = [
    ("Compliance module", "proposal", "negotiation", 0, "09:12"),
    ("Driver app", "negotiation", "won", None, "16:30"),
    ("Loyalty program", "new", "qualified", 5, "14:00"),
]

# The mockup's seven recent notes, calls and emails.
# (type, description, contact, deal, days before the mockup's day, "HH:MM")
RECENT_ACTIVITIES = [
    ("call", "Talked through the rollout timeline. Grace wants to start in January.", "Grace Liu", "Warehouse rollout", 0, "08:40"),
    ("email", "Sent the revised quote with the three-year discount.", "Dana Whitfield", "Annual contract", 3, "15:20"),
    ("note", "Budget approved for next quarter. Waiting on their legal team.", "Priya Nair", "Enterprise licence", 4, "16:05"),
    ("call", "Discovery call. They need single sign-on before rollout.", "Arjun Mehta", "Field service app", 4, "11:30"),
    ("email", "Shared the Summit Health case study.", "Ruth Adeyemi", "Patient intake", 5, "10:15"),
    ("call", "Left a voicemail about the security review.", "Raj Patel", "Route planning", 6, "14:45"),
    ("note", "Met at the logistics expo. Interested in fleet tracking.", "Owen Clarke", "Fleet tracking pilot", 7, "17:10"),
]

# The mockup's nine follow-ups that aren't done: 4 overdue, 1 due today and 4 coming up.
# (type, description, contact, deal, logged days before, follow-up days from the mockup's day)
OPEN_FOLLOW_UPS = [
    ("call", "Call Dana about the revised quote", "Dana Whitfield", "Annual contract", 12, -6),
    ("email", "Send the security questionnaire", "Raj Patel", "Route planning", 11, -4),
    ("email", "Email the pricing options", "Lena Ortiz", "Booking integration", 10, -3),
    ("call", "Check in after the demo", "Tom Becker", "Loyalty program", 9, -2),
    ("call", "Agree contract terms with Priya", "Priya Nair", "Enterprise licence", 8, 0),
    ("email", "Send the proposal draft", "Mark Hollis", "Claims dashboard", 9, 1),
    ("note", "Book the onsite visit", "James Whitaker", "Compliance module", 10, 2),
    ("call", "Ask for trial feedback", "Arjun Mehta", "Field service app", 11, 3),
    ("call", "Intro call about the supplier portal", "Sofia Reyes", "Supplier portal", 8, 4),
]

# Sixty-four more notes, calls and emails, older than the recent ones.
# (type, description, contact, deal or None, days before the anchor, follow-up days after it was logged or None)
# The anchor is the deal's close date for won and lost deals, and the mockup's day otherwise.
# Every follow-up here is done.
MORE_ACTIVITIES = [
    # Open deals
    ("call", "Intro call with Hannah. Three chairs and a new hygienist starting in February.", "Hannah Moss", "Practice suite", 12, 3),
    ("email", "Sent the brand audit outline and a sample report.", "Isla Finch", "Brand audit", 9, 5),
    ("note", "Sofia's team spends two days a month chasing supplier invoices.", "Sofia Reyes", "Supplier portal", 15, None),
    ("call", "Daniel asked about pricing for 120 staff seats.", "Daniel Osei", "Staff licences", 18, 4),
    ("email", "Sent a short questionnaire about their current data sources.", "Mei Tanaka", "Data review", 10, None),
    ("call", "Walked Peter through the scanner hardware options.", "Peter Lang", "Warehouse rollout", 21, 7),
    ("email", "Sent the rollout plan for both warehouses.", "Grace Liu", "Warehouse rollout", 30, None),
    ("note", "Zoe confirmed they use Microsoft Entra for sign-on.", "Zoe Fraser", "Field service app", 14, None),
    ("call", "Lena wants the integration live before the spring season.", "Lena Ortiz", "Booking integration", 25, 5),
    ("email", "Shared the API documentation with Oliver.", "Oliver Hughes", "Booking integration", 16, None),
    ("call", "Amara walked us through the paper intake forms they use today.", "Amara Okafor", "Patient intake", 20, 6),
    ("email", "Sent loyalty program examples from two other outdoor retailers.", "Tom Becker", "Loyalty program", 12, None),
    ("call", "Jack needs the three-year total before the board meeting.", "Jack Turner", "Annual contract", 22, 4),
    ("note", "Dana prefers quarterly billing over annual.", "Dana Whitfield", "Annual contract", 35, None),
    ("email", "Sent the proposal for project tracking across their four studios.", "Felix Grant", "Project tracking", 11, 7),
    ("call", "Emily wants claims ageing shown by region.", "Emily Shaw", "Claims dashboard", 19, None),
    ("note", "Mark is presenting the proposal to the claims team next week.", "Mark Hollis", "Claims dashboard", 9, None),
    ("call", "Chloe confirmed 14 stores are in scope for the upgrade.", "Chloe Park", "POS upgrade", 17, 3),
    ("email", "Sent Noah the hardware compatibility list.", "Noah Price", "POS upgrade", 13, None),
    ("call", "Victoria asked for a security review before signing.", "Victoria Hale", "Enterprise licence", 24, 5),
    ("email", "Sent the revised licence terms for 900 users.", "Priya Nair", "Enterprise licence", 14, None),
    ("call", "Carlos wants route planning tested on the Denver depot first.", "Carlos Mendes", "Route planning", 28, 7),
    ("note", "Raj is waiting on their security team before he can sign.", "Raj Patel", "Route planning", 11, None),
    ("call", "Fiona listed the reports their regulator asks for each quarter.", "Fiona Reid", "Compliance module", 20, 4),
    ("email", "Sent the compliance module demo recording.", "James Whitaker", "Compliance module", 9, None),
    # Contacts with no deal
    ("email", "Ben asked for a reference customer in logistics.", "Ben Carter", None, 40, None),
    ("call", "Elena may bring us into a retail client next year.", "Elena Vasquez", None, 45, 14),
    ("email", "Sent Marcus our case studies for construction firms.", "Marcus Webb", None, 60, None),
    ("note", "Met Yuki at the procurement conference. Advises mid-size manufacturers.", "Yuki Sato", None, 75, None),
    ("call", "Rosa starts an interim role in March and wants a demo then.", "Rosa Lindqvist", None, 30, 10),
    ("email", "Laura asked about patient reminder features.", "Laura Kim", None, 50, None),
    ("call", "Helen manages the school budgets. Renewal talks start in April.", "Helen Ward", None, 65, 20),
    ("note", "Aisha is leading the council's move to online forms.", "Aisha Rahman", None, 55, None),
    ("email", "Sent Hugo the invoice copies he asked for.", "Hugo Bennett", None, 80, None),
    # Won deals
    ("call", "Owen confirmed the driver app rollout for all 40 drivers.", "Owen Clarke", "Driver app", 6, 3),
    ("email", "Sent the final case portal quote.", "Nora Quinn", "Case portal", 10, 5),
    ("call", "Sam needs permit tracking live before the new year.", "Sam Doyle", "Permit tracker", 14, None),
    ("note", "Brokers want quotes back in under a minute.", "Mark Hollis", "Broker portal", 20, None),
    ("email", "Sent the website rebuild timeline.", "Isla Finch", "Website rebuild", 12, 4),
    ("call", "Ruth agreed to a two-clinic trial of scheduling.", "Ruth Adeyemi", "Scheduling", 18, 7),
    ("note", "Pilot results: 20% fewer missed appointments.", "Priya Nair", "Clinic pilot", 5, None),
    ("call", "Grace signed off the pilot scope.", "Grace Liu", "Pilot", 15, 5),
    ("email", "Sent the asset register import template.", "Arjun Mehta", "Asset register", 9, 3),
    ("call", "James walked us through their audit findings.", "James Whitaker", "Audit trail", 25, 7),
    ("email", "Sent the inventory sync proposal.", "Sofia Reyes", "Inventory sync", 16, 6),
    ("call", "Chloe wants gift cards ready for the holiday season.", "Chloe Park", "Gift cards", 22, None),
    ("note", "Felix's team keeps twelve years of drawings on paper.", "Felix Grant", "Document vault", 30, None),
    ("email", "Sent the guest wifi portal mockups.", "Lena Ortiz", "Guest wifi portal", 8, 3),
    ("call", "Daniel confirmed the parent app budget.", "Daniel Osei", "Parent app", 12, 5),
    ("email", "Sent the online store quote.", "Tom Becker", "Online store", 18, 7),
    ("call", "Raj wants sensors in three yards.", "Raj Patel", "Yard sensors", 21, 5),
    ("email", "Sent the ad tracking statement of work.", "Dana Whitfield", "Ad tracking", 10, 4),
    ("call", "Owen agreed to the dispatch module price.", "Owen Clarke", "Dispatch module", 7, None),
    ("email", "Sent the staff rota setup guide.", "Priya Nair", "Staff rota", 14, 7),
    ("note", "The council has 40,000 paper records to scan.", "Sam Doyle", "Records scan", 20, None),
    ("call", "Nora approved the billing review.", "Nora Quinn", "Billing review", 6, 3),
    ("email", "Sent the booking site design.", "Hannah Moss", "Booking site", 15, 5),
    ("call", "Grace ordered labels for both warehouses.", "Grace Liu", "Barcode labels", 1, None),
    # Lost deals
    ("call", "Dana said the podcast budget moved to next year.", "Dana Whitfield", "Podcast ads", 3, None),
    ("email", "Mei chose a supplier their parent company already uses.", "Mei Tanaka", "Lab portal", 2, None),
    ("call", "Lena said the revenue tool was over budget.", "Lena Ortiz", "Revenue tool", 4, 30),
    ("note", "Kestrel will run drone surveys in-house.", "Arjun Mehta", "Drone survey", 2, None),
    ("email", "Sent a revised recall tracker price.", "Sofia Reyes", "Recall tracker", 12, 7),
    ("call", "James said the kiosk project is on hold.", "James Whitaker", "Branch kiosks", 1, None),
]
