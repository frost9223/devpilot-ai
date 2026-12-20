def shipping_fee(subtotal: int) -> int:
    """Charge $5 shipping on orders below $50. All values are cents."""
    return 0 if subtotal >= 5000 else 500
