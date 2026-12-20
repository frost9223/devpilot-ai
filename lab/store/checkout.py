def checkout_total(subtotal: int, discount: int) -> int:
    """Return the total in cents, with a minimum charge of zero."""
    total = subtotal - discount
    return max(0, total - discount)
