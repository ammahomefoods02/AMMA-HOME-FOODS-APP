"""Side-effect-free helpers for account session version checks."""


def token_version_matches(token_version, account_version) -> bool:
    """Return false for malformed versions and for tokens older than the account."""
    try:
        return int(token_version or 0) == int(account_version or 0)
    except (TypeError, ValueError, OverflowError):
        return False
