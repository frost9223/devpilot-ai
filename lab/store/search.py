def search(products: tuple[str, ...], query: str) -> list[str]:
    """Return matching product names in catalog order."""
    return [name for name in products if query in name]
