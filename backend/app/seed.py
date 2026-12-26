"""Sample data (R52) and the reset command (R3, concern 18).

    uv run python -m backend.app.seed            asks you to type yes, then resets
    uv run python -m backend.app.seed --yes      resets without asking
    uv run python -m backend.app.seed --large    sample data plus enough records
                                                 for 5,000 contacts and 2,000 deals (R53)

Every date is relative to the day the seed runs, so the data never looks old.
The deals, names and follow-ups match the approved mockup D.
"""

from __future__ import annotations

import argparse
import random
import sys
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta

from sqlalchemy import Engine, insert

from . import config
from .db import (
    activities,
    contacts,
    deal_stage_history,
    deals,
    get_engine,
    metadata,
    organizations,
    record_counts,
)
from .stages import DEFAULT_PROBABILITY, OPEN_STAGES

# The mockups were drawn with this as "today"; their dates become offsets from it.
MOCKUP_TODAY = date(2026, 12, 14)

# name, industry, notes
ORGANIZATIONS = [
    ("Halden Logistics", "Logistics", "Three depots in the north. Buys in phases."),
    ("Brightwater Dental", "Healthcare", None),
    ("Corvid Analytics", "Software", "Small team, quick decisions."),
    ("Pinecrest Foods", "Food and drink", None),
    ("Lumen Architecture", "Professional services", None),
    ("Juniper Schools", "Education", "Budget is set each spring."),
    ("Atlas Freight", "Logistics", None),
    ("Saltmarsh Brewing", "Food and drink", None),
    ("Tessera Health", "Healthcare", "Procurement needs three quotes for anything over US$25,000."),
    ("Ridgeway Outdoors", "Retail", None),
    ("Ferro Manufacturing", "Manufacturing", "Long-standing customer since 2024."),
    ("Kestrel Legal", "Professional services", None),
    ("Quayside Hotels", "Hospitality", "Four hotels on the coast."),
    ("Orbital Print Co.", "Manufacturing", None),
    ("Verdant Energy", "Energy", None),
    ("Marlow & Finch", "Professional services", None),
    ("Northwind Traders", "Retail", None),
    ("Cobalt Insurance", "Finance", None),
    ("Harbor Credit Union", "Finance", "Met at the regional business fair."),
    ("Elm Street Bakery", "Food and drink", None),
    ("Granite Construction", "Construction", None),
    ("Bluefin Marine", "Logistics", None),
    ("Summit Physio", "Healthcare", None),
    ("Clearview Opticians", "Retail", None),
    ("Redwood Accounting", "Finance", None),
]

# name, organization, main contact, stage, value in US$, close date (mockup calendar)
DEALS = [
    ("Warehouse scanners", "Halden Logistics", "Priya Nair", "new", 8500, "2027-03-20"),
    ("Clinic booking system", "Brightwater Dental", "Tom Becker", "new", 12000, "2027-02-26"),
    ("Data audit", "Corvid Analytics", "Aisha Khan", "new", 15500, "2027-04-09"),
    ("Menu boards", "Pinecrest Foods", "Marcus Lee", "new", 9000, "2027-03-05"),
    ("Studio fit-out", "Lumen Architecture", "Elena Rossi", "new", 14000, "2027-04-09"),
    ("Staff training", "Juniper Schools", "Sam Okafor", "new", 11000, "2026-12-04"),
    ("Fleet tracking", "Atlas Freight", "Grace Liu", "new", 18000, "2027-03-31"),
    ("Website refresh", "Saltmarsh Brewing", "Daniel Ortiz", "new", 8000, "2027-01-29"),
    ("Patient portal", "Tessera Health", "Hannah Weiss", "qualified", 24000, "2027-02-12"),
    ("Retail displays", "Ridgeway Outdoors", "Ravi Patel", "qualified", 18500, "2026-12-08"),
    ("Plant sensors", "Ferro Manufacturing", "Chloe Martin", "qualified", 32000, "2027-03-12"),
    ("Case archive", "Kestrel Legal", "Jonas Berg", "qualified", 15000, "2026-12-09"),
    ("Guest wifi", "Quayside Hotels", "Nadia Costa", "qualified", 21000, "2027-02-05"),
    ("Print workflow", "Orbital Print Co.", "Leo Fischer", "qualified", 12500, "2027-01-15"),
    ("Solar monitoring", "Verdant Energy", "Maya Brooks", "qualified", 19500, "2027-03-26"),
    ("Consulting retainer", None, "Ben Carter", "qualified", 9500, "2027-02-10"),
    ("Northwind renewal", "Northwind Traders", "Oliver Shaw", "qualified", 14000, "2027-02-20"),
    ("Annual support plan", "Ferro Manufacturing", "Chloe Martin", "proposal", 42000, "2027-01-29"),
    ("Route planning", "Halden Logistics", "Priya Nair", "proposal", 28500, "2026-12-11"),
    ("Reporting suite", "Corvid Analytics", "Owen Grant", "proposal", 35000, "2027-02-19"),
    ("Front desk tablets", "Brightwater Dental", "Tom Becker", "proposal", 19500, "2027-01-08"),
    ("Booking engine", "Quayside Hotels", "Nadia Costa", "proposal", 38000, "2027-02-26"),
    ("Cold room sensors", "Pinecrest Foods", "Marcus Lee", "proposal", 24000, "2026-12-18"),
    ("Bookkeeping app", None, "Zoe Adams", "proposal", 6500, "2027-01-12"),
    ("Network upgrade", "Tessera Health", "Hannah Weiss", "negotiation", 58000, "2026-12-31"),
    ("Point of sale", "Ridgeway Outdoors", "Ravi Patel", "negotiation", 36800, "2026-12-03"),
    ("Grid analytics", "Verdant Energy", "Maya Brooks", "negotiation", 44000, "2027-01-15"),
    ("Document management", "Marlow & Finch", "Isla Murray", "negotiation", 26000, "2026-12-22"),
    ("Warehouse racking", "Halden Logistics", None, "negotiation", 26500, "2027-01-20"),
    ("Payroll integration", "Lumen Architecture", "Elena Rossi", "won", 28500, "2026-12-13"),
    ("Security cameras", "Atlas Freight", "Grace Liu", "won", 18000, "2026-12-04"),
    ("Loyalty app", "Saltmarsh Brewing", "Daniel Ortiz", "won", 36200, "2026-11-24"),
    ("Laptop refresh", "Kestrel Legal", "Jonas Berg", "won", 22000, "2026-11-09"),
    ("Inventory system", "Pinecrest Foods", "Marcus Lee", "won", 34800, "2026-10-28"),
    ("Room sensors", "Quayside Hotels", "Nadia Costa", "won", 22000, "2026-10-17"),
    ("Backup service", "Marlow & Finch", "Isla Murray", "won", 15000, "2026-10-06"),
    ("Telehealth setup", "Tessera Health", "Hannah Weiss", "won", 26100, "2026-09-25"),
    ("Store wifi", "Ridgeway Outdoors", "Ravi Patel", "won", 18000, "2026-09-11"),
    ("Machine monitoring", "Ferro Manufacturing", "Chloe Martin", "won", 32300, "2026-08-27"),
    ("Dashboards", "Corvid Analytics", "Owen Grant", "won", 20000, "2026-08-12"),
    ("Classroom tablets", "Juniper Schools", "Sam Okafor", "won", 24600, "2026-07-30"),
    ("Label printers", "Orbital Print Co.", "Leo Fischer", "won", 15000, "2026-07-14"),
    ("Depot cameras", "Halden Logistics", "Priya Nair", "won", 30900, "2026-06-26"),
    ("Meter rollout", "Verdant Energy", "Maya Brooks", "won", 18000, "2026-06-09"),
    ("Phone system", "Brightwater Dental", "Tom Becker", "won", 22500, "2026-05-21"),
    ("Site survey", "Ferro Manufacturing", "Chloe Martin", "won", 21800, "2026-04-23"),
    ("Email migration", "Kestrel Legal", "Jonas Berg", "won", 15000, "2026-04-08"),
    ("Staff onboarding", "Quayside Hotels", "Nadia Costa", "won", 26200, "2026-03-26"),
    ("Signage", "Saltmarsh Brewing", "Daniel Ortiz", "won", 15000, "2026-03-12"),
    ("Server move", "Corvid Analytics", "Aisha Khan", "won", 24000, "2026-02-19"),
    ("Handheld scanners", "Halden Logistics", "Priya Nair", "won", 18500, "2026-01-22"),
    ("Event ticketing", "Quayside Hotels", "Nadia Costa", "lost", 12000, "2026-12-10"),
    ("Fleet leasing", "Atlas Freight", "Grace Liu", "lost", 45000, "2026-11-20"),
    ("Kiosk app", "Pinecrest Foods", "Marcus Lee", "lost", 8500, "2026-10-14"),
    ("Planning pilot", "Ferro Manufacturing", "Chloe Martin", "lost", 22000, "2026-09-03"),
    ("Clinic tablets", "Tessera Health", "Hannah Weiss", "lost", 16000, "2026-07-22"),
    ("Data centre move", "Corvid Analytics", "Owen Grant", "lost", 30000, "2026-05-29"),
    ("Brewery sensors", "Saltmarsh Brewing", None, "lost", 9500, "2026-03-18"),
    ("Research tool", "Kestrel Legal", "Jonas Berg", "lost", 19000, "2026-02-06"),
]

# The reopened deal: won 70 days ago, reopened to Proposal 21 days ago.
REOPENED = "Annual support plan"
MANUAL_PROBABILITY = {"Network upgrade": 60, "Grid analytics": 50}
# Last stage change, in hours before now, for the mockup's recent activity.
RECENT_CHANGES_HOURS = {"Document management": 2, "Solar monitoring": 50}
LOST_FROM = {"Event ticketing": "negotiation"}

# Contacts named in the mockups: name -> job title
NAMED_CONTACTS = {
    "Priya Nair": "Operations director",
    "Tom Becker": "Practice manager",
    "Aisha Khan": "Head of data",
    "Owen Grant": "Chief technology officer",
    "Marcus Lee": "Owner",
    "Elena Rossi": "Studio manager",
    "Sam Okafor": "Head teacher",
    "Grace Liu": "Fleet manager",
    "Daniel Ortiz": "Co-founder",
    "Hannah Weiss": "IT manager",
    "Ravi Patel": "Retail director",
    "Chloe Martin": "Plant manager",
    "Jonas Berg": "Partner",
    "Nadia Costa": "General manager",
    "Leo Fischer": "Production lead",
    "Maya Brooks": "Programme manager",
    "Isla Murray": "Office manager",
    "Oliver Shaw": "Buyer",
}
# Contacts with no organization: name, job title, status
FREE_CONTACTS = [
    ("Ben Carter", "Independent consultant", "qualified"),
    ("Zoe Adams", "Freelance bookkeeper", "lead"),
    ("Mia Novak", "Event planner", "lead"),
    ("Lucas Hart", "Photographer", "lead"),
]
DELETED_CONTACT = ("Jane Doe", "Northwind Traders", "Operations manager", "qualified")

FIRST_NAMES = [
    "Adam",
    "Alice",
    "Amir",
    "Anna",
    "Ben",
    "Carla",
    "Chris",
    "Dana",
    "David",
    "Eva",
    "Farah",
    "Finn",
    "Georgia",
    "Hugo",
    "Ines",
    "Ivan",
    "Jack",
    "Julia",
    "Kai",
    "Laura",
    "Liam",
    "Lina",
    "Mark",
    "Mei",
    "Nina",
    "Noah",
    "Olga",
    "Paul",
    "Rosa",
    "Ryan",
    "Sara",
    "Simon",
    "Sofia",
    "Theo",
    "Uma",
    "Victor",
    "Wendy",
    "Yusuf",
    "Zara",
    "Ella",
]
LAST_NAMES = [
    "Andersen",
    "Baker",
    "Clarke",
    "Diaz",
    "Evans",
    "Foster",
    "Garcia",
    "Hughes",
    "Ito",
    "Jensen",
    "Kowalski",
    "Lopez",
    "Moreno",
    "Nguyen",
    "O'Brien",
    "Park",
    "Quinn",
    "Reyes",
    "Silva",
    "Turner",
    "Usman",
    "Varga",
    "Walsh",
    "Young",
    "Zhang",
    "Bianchi",
    "Dubois",
    "Haas",
    "Kim",
    "Moss",
]
JOB_TITLES = [
    "Finance director",
    "Purchasing manager",
    "IT lead",
    "Office manager",
    "Operations manager",
    "Marketing manager",
    "Chief executive",
    "Project manager",
    "Head of sales",
    "Accounts assistant",
]

ACTIVITY_TEXT = {
    "call": [
        "Intro call. Interested, wants a proposal by the end of the month.",
        "Checked in on timing. Decision expected next month.",
        "Discussed budget and next steps.",
        "Walked through the rollout plan.",
        "Left a voicemail about the proposal.",
        "Quick call to confirm who signs off.",
    ],
    "email": [
        "Sent the proposal and pricing.",
        "Sent a short follow-up after the meeting.",
        "Shared two pricing options.",
        "Answered questions about support hours.",
        "Sent the contract for review.",
        "Sent the case study they asked for.",
    ],
    "note": [
        "Prefers email over calls.",
        "The finance director makes the final decision.",
        "Asked for references from similar companies.",
        "Wants to start in the new quarter.",
        "Price is the main concern.",
        "Happy with the service so far.",
    ],
}

# (type, description, deal or contact name, on_deal, follow-up offset, happened days ago)
CURATED_ACTIVITIES = [
    ("call", "Call Hannah Weiss about contract terms", "Network upgrade", True, -4, 9),
    ("email", "Send the revised quote to Priya Nair", "Route planning", True, -3, 8),
    ("email", "Send Jonas Berg the scope document", "Case archive", True, -2, 10),
    ("call", "Book a discovery call with Aisha Khan", "Aisha Khan", False, -6, 14),
    ("email", "Email Owen Grant the reference list", "Owen Grant", False, -1, 7),
    ("call", "Product demo with Grace Liu", "Fleet tracking", True, 1, 11),
    ("note", "Check redlines from Isla Murray", "Document management", True, 2, 12),
    ("call", "Agree rollout dates with Ravi Patel", "Point of sale", True, 3, 13),
    ("email", "Send sample menu boards to Marcus Lee", "Menu boards", True, 4, 15),
    ("call", "Follow up with Nadia Costa on pricing", "Booking engine", True, 7, 16),
]
# (type, description, deal, hours ago)
RECENT_ACTIVITIES = [
    ("call", "Legal review is done. Waiting on finance sign-off.", "Network upgrade", 3),
    ("email", "Sent support plan pricing for 2027", "Annual support plan", 26),
    ("note", "Wants a pilot on 10 trucks before the full order.", "Fleet tracking", 49),
    ("call", "Walked through the tablet options.", "Front desk tablets", 74),
    ("email", "Shared case studies from two hotel groups.", "Booking engine", 122),
    ("note", "Budget confirmed for Q1.", "Grid analytics", 145),
]
JANE_ACTIVITIES = [
    ("call", "Intro call. Interested in a stock tracking pilot.", 55),
    ("email", "Sent the product overview.", 50),
    ("note", "Asked about bulk pricing for the spring range.", 40),
]


def _domain(org_name: str) -> str:
    slug = "".join(ch for ch in org_name.lower() if ch.isalnum())
    return f"{slug}.example"


@dataclass
class Builder:
    today: date
    now: datetime
    rng: random.Random
    orgs: list[dict] = field(default_factory=list)
    contacts: list[dict] = field(default_factory=list)
    deals: list[dict] = field(default_factory=list)
    history: list[dict] = field(default_factory=list)
    activities: list[dict] = field(default_factory=list)
    used_names: set[str] = field(default_factory=set)

    def days_ago(self, days: float) -> datetime:
        return self.now - timedelta(days=days)

    def stamp(self, d: date) -> datetime:
        moment = datetime.combine(d, time(9 + self.rng.randrange(8), self.rng.randrange(60)))
        return min(moment, self.now)

    # ---------- records ----------

    def add_org(self, name: str, industry: str | None, notes: str | None, website: bool = True) -> dict:
        created = self.days_ago(self.rng.randint(200, 500))
        row = {
            "id": len(self.orgs) + 1,
            "name": name,
            "website": f"https://{_domain(name)}" if website else None,
            "industry": industry,
            "notes": notes,
            "created_at": created,
            "updated_at": created,
            "deleted_at": None,
        }
        self.orgs.append(row)
        return row

    def add_contact(self, name: str, org: dict | None, job: str | None, status: str) -> dict:
        self.used_names.add(name)
        created = self.days_ago(self.rng.randint(30, 400))
        # Every word of the name, dotted: "Adam Andersen 1412" -> adam.andersen.1412.
        words = ["".join(ch for ch in w if ch.isalnum() or ch == "-") for w in name.lower().split()]
        local = ".".join(w for w in words if w)
        domain = _domain(org["name"]) if org else "".join(words) + ".example"
        row = {
            "id": len(self.contacts) + 1,
            "organization_id": org["id"] if org else None,
            "name": name,
            "email": None if self.rng.random() < 0.06 else f"{local}@{domain}",
            "phone": None
            if self.rng.random() < 0.12
            else f"(555) {self.rng.randint(100, 999)}-{self.rng.randint(1000, 9999)}",
            "job_title": job,
            "status": status,
            "created_at": created,
            "updated_at": created,
            "deleted_at": None,
        }
        self.contacts.append(row)
        return row

    def new_person(self) -> str:
        while True:
            name = f"{self.rng.choice(FIRST_NAMES)} {self.rng.choice(LAST_NAMES)}"
            if name not in self.used_names:
                return name

    def add_deal(
        self,
        name: str,
        org: dict | None,
        contact: dict | None,
        stage: str,
        value: int,
        close: date | None,
        position: float,
        path: list[str],
        last_change: datetime,
        probability: int | None = None,
    ) -> dict:
        deal_id = len(self.deals) + 1
        # Walk back from the last change to date the earlier steps.
        moments = [last_change]
        for _ in path[1:]:
            moments.append(moments[-1] - timedelta(days=self.rng.randint(5, 21), hours=self.rng.randint(0, 8)))
        moments.reverse()
        previous = None
        for step, moment in zip(path, moments):
            self.history.append(
                {
                    "id": len(self.history) + 1,
                    "deal_id": deal_id,
                    "from_stage": previous,
                    "to_stage": step,
                    "changed_at": moment,
                }
            )
            previous = step
        row = {
            "id": deal_id,
            "organization_id": org["id"] if org else None,
            "main_contact_id": contact["id"] if contact else None,
            "name": name,
            "stage": stage,
            "value_cents": value * 100,
            "probability": DEFAULT_PROBABILITY[stage] if probability is None else probability,
            "close_date": close,
            "position": position,
            "created_at": moments[0],
            "updated_at": moments[-1],
            "deleted_at": None,
        }
        self.deals.append(row)
        return row

    def add_activity(
        self,
        kind: str,
        description: str,
        happened_at: datetime,
        *,
        contact: dict | None = None,
        deal: dict | None = None,
        follow_up: date | None = None,
        done: bool = False,
    ) -> dict:
        row = {
            "id": len(self.activities) + 1,
            "type": kind,
            "contact_id": contact["id"] if contact else None,
            "deal_id": deal["id"] if deal else None,
            "description": description,
            "happened_at": happened_at,
            "follow_up_date": follow_up,
            "done": done,
            "created_at": happened_at,
            "updated_at": happened_at,
            "deleted_at": None,
        }
        self.activities.append(row)
        return row

    def stage_path(self, stage: str, lost_from: str | None = None) -> list[str]:
        order = list(OPEN_STAGES)
        if stage == "won":
            return [*order, "won"]
        if stage == "lost":
            stop = lost_from or self.rng.choice(["qualified", "proposal", "negotiation"])
            return [*order[: order.index(stop) + 1], "lost"]
        return order[: order.index(stage) + 1]


def _add_named_contacts(b: Builder, orgs_by_name: dict[str, dict]) -> dict[str, dict]:
    """The mockup's contacts, by name. They take the organization of their first deal."""
    won_contacts = {d[2] for d in DEALS if d[3] == "won"}
    contacts_by_name: dict[str, dict] = {}
    for _deal_name, org_name, contact_name, *_ in DEALS:
        if org_name and contact_name in NAMED_CONTACTS and contact_name not in contacts_by_name:
            status = "customer" if contact_name in won_contacts else "qualified"
            contacts_by_name[contact_name] = b.add_contact(
                contact_name, orgs_by_name[org_name], NAMED_CONTACTS[contact_name], status
            )
    return contacts_by_name


def _fill_organizations(b: Builder) -> None:
    """Bring every organization up to three contacts."""
    statuses = ["lead"] * 2 + ["qualified", "customer"]
    for org in b.orgs:
        while sum(1 for c in b.contacts if c["organization_id"] == org["id"]) < 3:
            b.add_contact(b.new_person(), org, b.rng.choice(JOB_TITLES), b.rng.choice(statuses))


def _stage_steps(b: Builder, name: str, stage: str, close: date) -> tuple[list[str], datetime]:
    """The stages a mockup deal went through, and when it reached the last one."""
    if name == REOPENED:
        # The earlier steps are dated back from the win; _add_reopen adds the reopen.
        return [*OPEN_STAGES, "won"], b.stamp(b.today - timedelta(days=70))
    if stage in ("won", "lost"):
        return b.stage_path(stage, LOST_FROM.get(name)), b.stamp(close)
    path = b.stage_path(stage)
    hours = RECENT_CHANGES_HOURS.get(name)
    return path, b.now - timedelta(hours=hours) if hours else b.days_ago(b.rng.randint(3, 40))


def _add_reopen(b: Builder, deal: dict, reopened_at: datetime) -> None:
    b.history.append(
        {
            "id": len(b.history) + 1,
            "deal_id": deal["id"],
            "from_stage": "won",
            "to_stage": deal["stage"],
            "changed_at": reopened_at,
        }
    )
    deal["updated_at"] = reopened_at


def _add_mockup_deals(b: Builder, orgs_by_name: dict[str, dict], contacts_by_name: dict[str, dict]) -> dict[str, dict]:
    """The mockup's deals with their stage history, by name."""
    positions: dict[str, int] = {}
    deals_by_name: dict[str, dict] = {}
    for name, org_name, contact_name, stage, value, close_iso in DEALS:
        positions[stage] = positions.get(stage, 0) + 1
        close = b.today + (date.fromisoformat(close_iso) - MOCKUP_TODAY)
        path, last_change = _stage_steps(b, name, stage, close)
        reopened_at = b.stamp(b.today - timedelta(days=21)) if name == REOPENED else None
        deal = b.add_deal(
            name,
            orgs_by_name[org_name] if org_name else None,
            contacts_by_name[contact_name] if contact_name else None,
            stage,
            value,
            close,
            float(positions[stage]),
            path,
            last_change,
            probability=MANUAL_PROBABILITY.get(name),
        )
        if reopened_at:
            _add_reopen(b, deal, reopened_at)
        deals_by_name[name] = deal
    return deals_by_name


def _add_mockup_activities(b: Builder, deals_by_name: dict[str, dict], contacts_by_name: dict[str, dict]) -> None:
    """Follow-ups and recent activity from the mockup."""
    for kind, text, target, on_deal, follow_offset, days_ago in CURATED_ACTIVITIES:
        b.add_activity(
            kind,
            text,
            b.days_ago(days_ago),
            deal=deals_by_name[target] if on_deal else None,
            contact=None if on_deal else contacts_by_name[target],
            follow_up=b.today + timedelta(days=follow_offset),
        )
    for kind, text, target, hours in RECENT_ACTIVITIES:
        b.add_activity(kind, text, b.now - timedelta(hours=hours), deal=deals_by_name[target])


def _delete_jane(b: Builder, jane: dict) -> None:
    """The deleted contact keeps their activities (R19), shown on Northwind's timeline."""
    for kind, text, days_ago in JANE_ACTIVITIES:
        b.add_activity(kind, text, b.days_ago(days_ago), contact=jane)
    jane["deleted_at"] = b.days_ago(12)
    jane["updated_at"] = jane["deleted_at"]


def _fill_activities(b: Builder, live_contacts: list[dict], total: int = 150) -> None:
    """Everything else: older activities, some with follow-ups done or further out."""
    while len(b.activities) < total:
        kind = b.rng.choice(("call", "email", "note"))
        text = b.rng.choice(ACTIVITY_TEXT[kind])
        deal = contact = None
        if b.rng.random() < 0.6:
            deal = b.rng.choice(b.deals)
            start, end = deal["created_at"], min(deal["updated_at"], b.now - timedelta(days=8))
            if end <= start:
                continue
            happened = start + (end - start) * b.rng.random()
        else:
            happened = b.days_ago(b.rng.uniform(8, 180))
            contact = b.rng.choice(live_contacts)
        happened = happened.replace(microsecond=0)
        follow_up, done = None, False
        roll = b.rng.random()
        if roll < 0.15:
            follow_up, done = happened.date() + timedelta(days=b.rng.randint(2, 7)), True
        elif roll < 0.25:
            follow_up = b.today + timedelta(days=b.rng.randint(10, 40))
        b.add_activity(kind, text, happened, deal=deal, contact=contact, follow_up=follow_up, done=done)


def build_sample(today: date, now: datetime, seed: int = 7) -> Builder:
    b = Builder(today=today, now=now, rng=random.Random(seed))
    orgs_by_name = {
        name: b.add_org(name, industry, notes, website=name != "Elm Street Bakery")
        for name, industry, notes in ORGANIZATIONS
    }
    contacts_by_name = _add_named_contacts(b, orgs_by_name)
    jane_name, jane_org, jane_job, jane_status = DELETED_CONTACT
    jane = b.add_contact(jane_name, orgs_by_name[jane_org], jane_job, jane_status)
    for name, job, status in FREE_CONTACTS:
        contacts_by_name[name] = b.add_contact(name, None, job, status)
    _fill_organizations(b)

    deals_by_name = _add_mockup_deals(b, orgs_by_name, contacts_by_name)
    _add_mockup_activities(b, deals_by_name, contacts_by_name)
    _delete_jane(b, jane)
    _fill_activities(b, [c for c in b.contacts if c is not jane])
    return b


PRODUCTS = [
    "Scanners",
    "Booking system",
    "Data audit",
    "Support plan",
    "Wifi upgrade",
    "Sensors",
    "Training",
    "Dashboards",
    "Tablets",
    "Cameras",
    "Migration",
    "Phone system",
    "Signage",
    "Printers",
    "Portal",
]
ORG_WORDS_A = [
    "North",
    "Blue",
    "Silver",
    "Oak",
    "Harbor",
    "Summit",
    "River",
    "Stone",
    "Bright",
    "Maple",
    "Iron",
    "Cedar",
]
ORG_WORDS_B = ["Logistics", "Foods", "Health", "Partners", "Retail", "Energy", "Systems", "Hotels", "Legal", "Works"]
INDUSTRIES = [
    "Logistics",
    "Food and drink",
    "Healthcare",
    "Professional services",
    "Retail",
    "Energy",
    "Software",
    "Hospitality",
    "Manufacturing",
    "Finance",
]


def add_large(b: Builder, contacts_total: int = 5000, deals_total: int = 2000, orgs_total: int = 500) -> None:
    """Grow the sample data to the size in R7 and R53."""
    rng = b.rng
    while len(b.orgs) < orgs_total:
        n = len(b.orgs)
        name = f"{rng.choice(ORG_WORDS_A)} {rng.choice(ORG_WORDS_B)} {n}"
        b.add_org(name, rng.choice(INDUSTRIES), None)
    statuses = ["lead", "lead", "qualified", "customer"]
    while len(b.contacts) < contacts_total:
        n = len(b.contacts)
        name = f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)} {n}"
        org = rng.choice(b.orgs) if rng.random() < 0.95 else None
        b.add_contact(name, org, rng.choice(JOB_TITLES), rng.choice(statuses))
    positions: dict[str, float] = {}
    for d in b.deals:
        positions[d["stage"]] = max(positions.get(d["stage"], 0.0), d["position"])
    weights = {"new": 3, "qualified": 3, "proposal": 3, "negotiation": 2, "won": 5, "lost": 3}
    stages = list(weights)
    while len(b.deals) < deals_total:
        stage = rng.choices(stages, weights=[weights[s] for s in stages])[0]
        contact = rng.choice(b.contacts) if rng.random() < 0.9 else None
        if contact is not None and contact["deleted_at"] is not None:
            contact = None
        org = None
        if contact and contact["organization_id"]:
            org = b.orgs[contact["organization_id"] - 1]
        elif contact is None or rng.random() < 0.5:
            org = rng.choice(b.orgs)
        if org is None and contact is None:
            org = rng.choice(b.orgs)
        if stage in ("won", "lost"):
            close = b.today - timedelta(days=rng.randint(1, 360))
            last_change = b.stamp(close)
        else:
            close = b.today + timedelta(days=rng.randint(-20, 120))
            last_change = b.days_ago(rng.randint(1, 60))
        positions[stage] = positions.get(stage, 0.0) + 1
        b.add_deal(
            f"{rng.choice(PRODUCTS)} {len(b.deals) + 1}",
            org,
            contact,
            stage,
            rng.randrange(20, 2000) * 100,
            close,
            positions[stage],
            b.stage_path(stage),
            last_change,
        )
    for _ in range(3000):
        kind = rng.choice(("call", "email", "note"))
        happened = b.days_ago(rng.uniform(1, 300)).replace(microsecond=0)
        deal = contact = None
        if rng.random() < 0.5:
            deal = rng.choice(b.deals)
        else:
            contact = rng.choice(b.contacts)
            if contact["deleted_at"] is not None:
                continue
        b.add_activity(kind, rng.choice(ACTIVITY_TEXT[kind]), happened, deal=deal, contact=contact)


def write(engine: Engine, b: Builder) -> None:
    """Replace every table with the builder's rows, in one transaction."""
    with engine.begin() as conn:
        metadata.drop_all(conn)
        metadata.create_all(conn)
        for table, rows in (
            (organizations, b.orgs),
            (contacts, b.contacts),
            (deals, b.deals),
            (deal_stage_history, b.history),
            (activities, b.activities),
        ):
            for start in range(0, len(rows), 500):
                conn.execute(insert(table), rows[start : start + 500])


def load_sample(engine: Engine | None = None, large: bool = False) -> Builder:
    b = build_sample(config.today(), config.now())
    if large:
        add_large(b)
    write(engine or get_engine(), b)
    return b


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Replace all data with the sample data.")
    parser.add_argument("--yes", action="store_true", help="skip the question")
    parser.add_argument("--large", action="store_true", help="load 5,000 contacts and 2,000 deals")
    args = parser.parse_args(argv)

    engine = get_engine()
    metadata.create_all(engine)
    counts = record_counts(engine)
    total = sum(counts.values())
    if total and not args.yes:
        print(
            f"This replaces all {total:,} records in {config.db_path()} with the sample data: "
            f"{counts['organizations']:,} organizations, {counts['contacts']:,} contacts, "
            f"{counts['deals']:,} deals and {counts['activities']:,} activities."
        )
        try:
            answer = input("Type yes to continue: ")
        except EOFError:
            answer = ""
        if answer.strip().lower() != "yes":
            print("Nothing was changed.")
            return 1

    b = load_sample(engine, large=args.large)
    print(
        f"Loaded the sample data: {len(b.orgs):,} organizations, {len(b.contacts):,} contacts, "
        f"{len(b.deals):,} deals and {len(b.activities):,} activities."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
