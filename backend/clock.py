"""Today's date and the time now, in the computer's local time.

Code calls `clock.today()` and `clock.now()` through this module, never
`date.today()` directly, so tests can fix the date.
"""

from datetime import date, datetime


def today() -> date:
    return date.today()


def now() -> datetime:
    return datetime.now().replace(microsecond=0)
