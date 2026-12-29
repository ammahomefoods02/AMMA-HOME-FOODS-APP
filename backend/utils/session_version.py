"""Side-effect-free helpers for account session version checks."""


def _normalize_version(value):
    """Accept only non-negative integers; missing legacy values mean version zero."""
    if value is None:
        return 0
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        return None
    return value


def token_version_matches(token_version, account_version) -> bool:
    """Fail closed for malformed versions and tokens older than the account."""
    token_value = _normalize_version(token_version)
    account_value = _normalize_version(account_version)
    return (
        token_value is not None
        and account_value is not None
        and token_value == account_value
    )
