"""Reviewed patch candidates for the four checkout-demo functions."""


# Reuse the store implementation for the shipping replay.
from .store.shipping import shipping_fee as shipping_fee


def checkout_total(subtotal: int, discount: int) -> int:
    """Return the total in cents, with a minimum charge of zero."""
    total = subtotal - discount
    return max(0, total)


def cart_count(quantities: tuple[int, ...]) -> int:
    """Count individual units in the cart."""
    return sum(quantities)


def search(products: tuple[str, ...], query: str) -> list[str]:
    """Return matching product names in catalog order."""
    term = query.casefold()
    return [name for name in products if term in name.casefold()]
