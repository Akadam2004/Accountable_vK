"""The Pydantic field types the records share (spec 2.1).

`frontend/src/lib/fields.ts` mirrors these with the same messages.
"""

import re
from datetime import datetime
from typing import Annotated, Any

from pydantic import AfterValidator, BeforeValidator

NAME_REQUIRED = "Name is required."
EMAIL_INVALID = "Enter an email address like name@company.com."
WEBSITE_INVALID = "Enter a website like company.com."
DOLLARS_INVALID = "Enter a whole number of dollars, 0 or more."
VALUE_REQUIRED = "Value is required."
PERCENT_INVALID = "Enter a whole number from 0 to 100."
DESCRIPTION_REQUIRED = "Description is required."

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
WEBSITE = re.compile(
    r"^(https?://)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d+)?(/\S*)?$",
    re.IGNORECASE,
)


def _required_text(message: str):
    def check(value: Any) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError(message)
        return value.strip()

    return check


def _text(value: str | None) -> str | None:
    """Trimmed, with an empty string stored as nothing."""
    if value is None:
        return None
    return value.strip() or None


def _email(value: str | None) -> str | None:
    text = _text(value)
    if text is not None and not EMAIL.match(text):
        raise ValueError(EMAIL_INVALID)
    return text


def _website(value: str | None) -> str | None:
    text = _text(value)
    if text is not None and not WEBSITE.match(text):
        raise ValueError(WEBSITE_INVALID)
    return text


def _whole_number(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, str) and re.fullmatch(r"\s*-?\d+\s*", value):
        return int(value)
    return None


def _dollars(value: Any) -> int:
    if value is None or value == "":
        raise ValueError(VALUE_REQUIRED)
    number = _whole_number(value)
    if number is None or number < 0:
        raise ValueError(DOLLARS_INVALID)
    return number


def _percent(value: Any) -> int | None:
    """A probability. Nothing means "the stage's usual one"."""
    if value is None or value == "":
        return None
    number = _whole_number(value)
    if number is None or not 0 <= number <= 100:
        raise ValueError(PERCENT_INVALID)
    return number


def search_name(name: str) -> str:
    """The lower-case copy of a name that search matches (spec C20). Python lower-cases it,
    rather than the database, so SQLite and Postgres match alike, accented letters included."""
    return name.lower()


def local_datetime(value: datetime) -> datetime:
    """Times are kept in the computer's local time, with no time zone."""
    if value.tzinfo is not None:
        return value.astimezone().replace(tzinfo=None)
    return value


Name = Annotated[str, BeforeValidator(_required_text(NAME_REQUIRED))]
Description = Annotated[str, BeforeValidator(_required_text(DESCRIPTION_REQUIRED))]
# Pydantic checks these are text first, then they're trimmed and checked.
Text = Annotated[str | None, AfterValidator(_text)]
Email = Annotated[str | None, AfterValidator(_email)]
Website = Annotated[str | None, AfterValidator(_website)]
Dollars = Annotated[int, BeforeValidator(_dollars)]
Percent = Annotated[int | None, BeforeValidator(_percent)]
