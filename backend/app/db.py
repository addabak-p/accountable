"""Tables, engine and the live-rows helpers.

Every read of a record table must start from one of the `live_*` helpers
(concern 7), so a soft-deleted row can never slip into a list, search,
timeline or dashboard figure.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    Select,
    String,
    Table,
    Text,
    create_engine,
    event,
    func,
    select,
)

from . import config
from .stages import STAGES

metadata = MetaData()

STATUSES = ("lead", "qualified", "customer")
ACTIVITY_TYPES = ("note", "call", "email")


def _in(column: str, values: tuple[str, ...]) -> str:
    # Builds a CHECK from fixed constants defined in this module, never from input.
    quoted = ",".join(f"'{v}'" for v in values)
    return f"{column} IN ({quoted})"


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
        Column("deleted_at", DateTime, nullable=True),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(320)),
    Column("industry", String(200)),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="RESTRICT")),
    Column("name", String(200), nullable=False),
    Column("email", String(320)),
    Column("phone", String(200)),
    Column("job_title", String(200)),
    Column("status", String(20), nullable=False, server_default="lead"),
    *_timestamps(),
    CheckConstraint(_in("status", STATUSES), name="contact_status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="RESTRICT")),
    Column("main_contact_id", Integer, ForeignKey("contacts.id", ondelete="RESTRICT")),
    Column("name", String(200), nullable=False),
    Column("stage", String(20), nullable=False, server_default="new"),
    Column("value_cents", Integer, nullable=False, server_default="0"),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Float, nullable=False),
    *_timestamps(),
    CheckConstraint(_in("stage", STAGES), name="deal_stage"),
    CheckConstraint("value_cents >= 0", name="deal_value"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="deal_probability"),
    # R9 on live rows: a deal needs an organization or a main contact.
    CheckConstraint(
        "deleted_at IS NOT NULL OR organization_id IS NOT NULL OR main_contact_id IS NOT NULL",
        name="deal_has_link",
    ),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(10), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="RESTRICT")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="RESTRICT")),
    Column("description", Text, nullable=False),
    Column("happened_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default="0"),
    *_timestamps(),
    CheckConstraint(_in("type", ACTIVITY_TYPES), name="activity_type"),
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="activity_one_link"),
)

deal_stage_history = Table(
    "deal_stage_history",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="RESTRICT"), nullable=False),
    Column("from_stage", String(20)),
    Column("to_stage", String(20), nullable=False),
    Column("changed_at", DateTime, nullable=False),
    CheckConstraint(_in("to_stage", STAGES), name="history_to_stage"),
)

RECORD_TABLES = (organizations, contacts, deals, activities)


def _live_index(name: str, table: Table, *cols) -> Index:
    return Index(name, *cols, sqlite_where=table.c.deleted_at.is_(None))


_live_index("ix_contacts_org", contacts, contacts.c.organization_id)
_live_index("ix_contacts_email", contacts, func.lower(contacts.c.email))
_live_index("ix_orgs_name", organizations, func.lower(organizations.c.name))
_live_index("ix_deals_org", deals, deals.c.organization_id)
_live_index("ix_deals_contact", deals, deals.c.main_contact_id)
_live_index("ix_deals_stage_pos", deals, deals.c.stage, deals.c.position)
_live_index("ix_acts_contact", activities, activities.c.contact_id)
_live_index("ix_acts_deal", activities, activities.c.deal_id)
_live_index("ix_acts_followup", activities, activities.c.follow_up_date, activities.c.done)
Index("ix_history_deal", deal_stage_history.c.deal_id, deal_stage_history.c.changed_at)
Index("ix_history_changed", deal_stage_history.c.changed_at)


# ---------- Live rows (concern 7) ----------


def live(table: Table, *columns) -> Select:
    """SELECT from `table` limited to rows that are not soft-deleted."""
    stmt = select(*columns) if columns else select(table)
    return stmt.where(table.c.deleted_at.is_(None))


def live_organizations(*columns) -> Select:
    return live(organizations, *columns)


def live_contacts(*columns) -> Select:
    return live(contacts, *columns)


def live_deals(*columns) -> Select:
    return live(deals, *columns)


def live_activities(*columns) -> Select:
    return live(activities, *columns)


# ---------- Engine ----------


def _on_connect(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.close()


@lru_cache(maxsize=8)
def _engine_for(path: str) -> Engine:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")
    event.listen(engine, "connect", _on_connect)
    return engine


def get_engine() -> Engine:
    """The engine for the database named by ACCOUNTABLE_DB (default data/accountable.db)."""
    return _engine_for(str(config.db_path()))


def init_db(engine: Engine | None = None) -> None:
    metadata.create_all(engine or get_engine())


def record_counts(engine: Engine | None = None) -> dict[str, int]:
    """Rows in each record table, deleted ones included (what a reset replaces)."""
    engine = engine or get_engine()
    with engine.connect() as conn:
        return {
            t.name: conn.execute(select(func.count()).select_from(t)).scalar_one()
            for t in RECORD_TABLES
        }


def is_empty(engine: Engine | None = None) -> bool:
    return sum(record_counts(engine).values()) == 0
