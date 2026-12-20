"""Replay checkout-demo issues using only the local functions defined here.

Issue numbers select a fixture. No user input is interpreted as code, paths,
Git refs or shell commands. Each original occupies a complete source file.
"""

from dataclasses import dataclass
from difflib import unified_diff
from inspect import getfile, getsource
from pathlib import Path
from typing import Any, Callable, NamedTuple

from . import candidates
from .store.cart import cart_count
from .store.checkout import checkout_total
from .store.search import search
from .store.shipping_before import shipping_fee as original_shipping_fee

_ROOT = Path(__file__).resolve().parents[1]


def _dollars(cents: int) -> str:
    return f"${cents // 100}.{cents % 100:02d}"


class _Example(NamedTuple):
    name: str
    args: tuple
    expected: Any


@dataclass(frozen=True)
class _Issue:
    number: int
    title: str
    body: str
    priority: str
    label: str
    original: Callable
    candidate: Callable
    cause: str
    fix: str
    pr_title: str
    examples: tuple[_Example, ...]
    display: Callable = str

    @property
    def path(self) -> str:
        return Path(getfile(self.original)).resolve().relative_to(_ROOT).as_posix()

    def patch(self) -> str:
        """Create a patch from the very functions run by the checks."""
        return "".join(unified_diff(
            getsource(self.original).splitlines(keepends=True),
            getsource(self.candidate).splitlines(keepends=True),
            fromfile=f"a/{self.path}",
            tofile=f"b/{self.path}",
        ))

    def check(self, example: _Example) -> dict:
        before = self.original(*example.args)
        after = self.candidate(*example.args)
        return {
            "name": example.name,
            "before": before == example.expected,
            "after": after == example.expected,
            "expected": self.display(example.expected),
            "actualBefore": self.display(before),
            "actualAfter": self.display(after),
        }


_ISSUES = (
    _Issue(
        128, "Discount applied twice at checkout",
        "A $10 coupon on an $80 order brings the total to $60. "
        "The customer should pay $70.",
        "High", "bug", checkout_total, candidates.checkout_total,
        "The total already includes the discount after the first subtraction. "
        "The return statement subtracts the same amount again.",
        "Return the discounted total with the existing zero floor.",
        "Apply checkout discounts only once",
        (
            _Example("$10 off an $80 order", (8000, 1000), 7000),
            _Example("Order without a coupon", (8000, 0), 8000),
            _Example("Coupon covers the full order", (8000, 8000), 0),
            _Example("Coupon exceeds the order total", (8000, 9000), 0),
        ),
        _dollars,
    ),
    _Issue(
        125, "Cart count ignores item quantity",
        "Adding two mugs and three notebooks shows 2 on the cart badge. "
        "The badge should show all 5 items.",
        "Medium", "bug", cart_count, candidates.cart_count,
        "The badge counts distinct cart rows. Each row counts as one even "
        "when it contains several units.",
        "Sum the quantities across all cart rows.",
        "Count individual units in the cart badge",
        (
            _Example("Two mugs and three notebooks", ((2, 3),), 5),
            _Example("Empty cart", ((),), 0),
            _Example("One item", ((1,),), 1),
            _Example("Three different single items", ((1, 1, 1),), 3),
        ),
    ),
    _Issue(
        121, "Search is case sensitive",
        "Searching for “mug” misses “Travel Mug”. Shoppers should get the "
        "same matches regardless of capitalization.",
        "Low", "improvement", search, candidates.search,
        "The search compares the original strings directly. Python treats "
        "uppercase and lowercase characters as distinct.",
        "Case-fold the query and each product name while preserving display names.",
        "Make product search case insensitive",
        (
            _Example("Lowercase query against mixed case", (("Travel Mug",), "mug"), ["Travel Mug"]),
            _Example("Exact product name", (("Desk", "Lamp"), "Desk"), ["Desk"]),
            _Example("No matching products", (("Chair",), "lamp"), []),
            _Example("Preserve catalog order", (("Tea", "Tea Set"), "Tea"), ["Tea", "Tea Set"]),
        ),
    ),
    _Issue(
        118, "Free shipping threshold is off by one",
        "An order of exactly $50 still incurs a $5 shipping charge. "
        "The free shipping offer starts at $50.",
        "Medium", "bug", original_shipping_fee, candidates.shipping_fee,
        "The strict comparison excludes orders worth exactly 5,000 cents.",
        "Include the threshold by changing the comparison to greater than or equal.",
        "Include $50 orders in free shipping",
        (
            _Example("Exactly $50", (5000,), 0),
            _Example("One cent below $50", (4999,), 500),
            _Example("One cent above $50", (5001,), 0),
            _Example("Order well below the threshold", (1200,), 500),
        ),
        _dollars,
    ),
)
_BY_NUMBER = {issue.number: issue for issue in _ISSUES}


def list_issues() -> list[dict]:
    """Return fresh JSON-ready issue metadata, in demo order."""
    return [
        {
            "number": issue.number,
            "title": issue.title,
            "body": issue.body,
            "priority": issue.priority,
            "label": issue.label,
            "path": issue.path,
        }
        for issue in _ISSUES
    ]


def investigate(number: int) -> dict:
    """Run the original and candidate, or raise KeyError for an unknown ID."""
    issue = _BY_NUMBER[number]
    tests = [issue.check(example) for example in issue.examples]
    first = tests[0]
    outcome = (
        f"the expected {first['actualAfter']}" if first["after"]
        else f"{first['actualAfter']} (expected {first['expected']})"
    )
    summary = (
        f"“{first['name']}” returned {first['actualBefore']} "
        f"on the original code. The patch returns {outcome}."
    )
    total = len(tests)
    before = sum(test["before"] for test in tests)
    after = sum(test["after"] for test in tests)
    return {
        "summary": summary,
        "cause": issue.cause,
        "plan": [
            f"Reproduce the reported behavior in {issue.original.__name__}().",
            issue.fix,
            f"Compare all {total} checks against the original and the candidate.",
        ],
        "path": issue.path,
        "diff": issue.patch(),
        "tests": tests,
        "prTitle": issue.pr_title,
        "prBody": (
            f"## Problem\n\n{issue.body}\n\n"
            f"## Proposed change\n\n{issue.fix}\n\n"
            f"## Verification\n\n{summary}\n\n"
            f"Checks passing for checkout-demo issue {number}\n"
            f"- Original — {before}/{total}\n"
            f"- Candidate — {after}/{total}\n\n"
            "Review the patch and rerun the checks before merging."
        ),
    }
