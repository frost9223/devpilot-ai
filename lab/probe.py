"""Compare the two local implementations on a bounded, user-supplied example."""

import json
import re

from . import _BY_NUMBER


def _cents(text: str, field: str) -> int:
    if not re.fullmatch(r"[0-9]{1,6}(?:\.[0-9]{1,2})?", text):
        raise ValueError(f"Enter {field} in USD from 0 to 999999.99 with up to two decimal places.")
    dollars, _, cents = text.partition(".")
    return int(dollars) * 100 + int(cents.ljust(2, "0"))


def _arguments(number: int, first: str, second: str) -> tuple:
    if number in (118, 125) and second:
        raise ValueError("This issue takes only one input.")
    if number == 128:
        return _cents(first, "the subtotal"), _cents(second, "the coupon")
    if number == 118:
        return (_cents(first, "the subtotal"),)

    items = tuple(item.strip() for item in first.split(",")) if first else ()
    if len(items) > 25:
        raise ValueError("Enter at most 25 comma-separated items.")
    if number == 125:
        if not all(re.fullmatch(r"[0-9]{1,4}", item) for item in items):
            raise ValueError("Enter comma-separated whole quantities from 0 to 9999.")
        return (tuple(map(int, items)),)
    if number == 121:
        if not items or not all(1 <= len(name) <= 60 for name in items):
            raise ValueError("Enter comma-separated product names of 1 to 60 characters each.")
        if not second:
            raise ValueError("Enter a search query.")
        return items, second
    raise KeyError(number)


def run_probe(number: int, raw: bytes | bytearray) -> dict[str, str]:
    issue = _BY_NUMBER[number]
    try:
        data = json.loads(raw)
    except (ValueError, RecursionError):
        raise ValueError("Send a valid JSON object.") from None
    if not isinstance(data, dict) or data.keys() - {"first", "second"}:
        raise ValueError("Send only the first and optional second input.")
    first, second = data.get("first"), data.get("second", "")
    for label, value, limit in (("first", first, 500), ("second", second, 60)):
        if not isinstance(value, str) or len(value) > limit or not value.isprintable():
            raise ValueError(f"The {label} input must be text of at most {limit} printable characters.")
    args = _arguments(number, first.strip(), second.strip())
    return {
        "actualBefore": issue.display(issue.original(*args)),
        "actualAfter": issue.display(issue.candidate(*args)),
    }
