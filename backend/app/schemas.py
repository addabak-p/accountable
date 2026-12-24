"""Request bodies (R8, S5, S8). Unknown fields are refused."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, model_validator

from .stages import STAGES

NAME_MAX = 200
TEXT_MAX = 10_000
EMAIL_MAX = 320
MAX_ID = 2**63 - 1  # the largest whole number SQLite holds
MAX_VALUE_CENTS = 100_000_000_000_000  # below US$1 trillion

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
WEBSITE_ERROR = "Website must start with http:// or https://"


def _strip(value: object) -> object:
    return value.strip() if isinstance(value, str) else value


def _blank_to_none(value: object) -> object:
    value = _strip(value)
    return None if value == "" else value


def _check_email(value: str | None) -> str | None:
    if value is not None and not EMAIL_RE.match(value):
        raise ValueError("Enter an email address such as jane@example.com")
    return value


def _check_website(value: str | None) -> str | None:
    if value is None:
        return None
    lower = value.lower()
    for scheme in ("http://", "https://"):
        if lower.startswith(scheme) and len(value) > len(scheme):
            return value
    raise ValueError(WEBSITE_ERROR)


def _local_naive(value: datetime) -> datetime:
    if value.tzinfo is not None:
        try:
            value = value.astimezone().replace(tzinfo=None)
        except (OverflowError, OSError, ValueError):
            # Too early or too late for this computer's clock to convert.
            raise ValueError("Enter a valid date and time") from None
    return value.replace(microsecond=0)


Name = Annotated[str, BeforeValidator(_strip), Field(min_length=1, max_length=NAME_MAX)]
OptionalText = Annotated[Annotated[str, Field(max_length=NAME_MAX)] | None, BeforeValidator(_blank_to_none)]
LongText = Annotated[Annotated[str, Field(max_length=TEXT_MAX)] | None, BeforeValidator(_blank_to_none)]
Description = Annotated[str, BeforeValidator(_strip), Field(min_length=1, max_length=TEXT_MAX)]
Email = Annotated[
    Annotated[str, Field(max_length=EMAIL_MAX)] | None, BeforeValidator(_blank_to_none), AfterValidator(_check_email)
]
Website = Annotated[
    Annotated[str, Field(max_length=EMAIL_MAX)] | None, BeforeValidator(_blank_to_none), AfterValidator(_check_website)
]
Id = Annotated[int, Field(ge=1, le=MAX_ID)]
Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
assert set(Stage.__args__) == set(STAGES)  # type: ignore[attr-defined]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class OrganizationIn(Strict):
    name: Name
    website: Website = None
    industry: OptionalText = None
    notes: LongText = None


class ContactIn(Strict):
    name: Name
    organization_id: Id | None = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    status: Literal["lead", "qualified", "customer"] = "lead"


class DealIn(Strict):
    name: Name
    organization_id: Id | None = None
    main_contact_id: Id | None = None
    stage: Stage = "new"
    value_cents: int = Field(default=0, ge=0, lt=MAX_VALUE_CENTS)
    # None means "follow the stage" (R11): the stage's usual probability on create
    # and on a stage change, or the current probability otherwise.
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None
    confirm_reopen: bool = False
    new_close_date: date | None = None

    @model_validator(mode="after")
    def _needs_a_link(self) -> "DealIn":
        if self.organization_id is None and self.main_contact_id is None:
            raise ValueError("NEEDS_LINK")
        return self


class DealMove(Strict):
    stage: Stage
    before_id: Id | None = None  # the card that will sit just above it
    after_id: Id | None = None  # the card that will sit just below it
    confirm_reopen: bool = False
    new_close_date: date | None = None


class ActivityIn(Strict):
    type: Literal["note", "call", "email"]
    contact_id: Id | None = None
    deal_id: Id | None = None
    description: Description
    happened_at: Annotated[datetime, AfterValidator(_local_naive)] | None = None
    follow_up_date: date | None = None
    done: bool = False

    @model_validator(mode="after")
    def _one_link(self) -> "ActivityIn":
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("ONE_LINK")
        return self
