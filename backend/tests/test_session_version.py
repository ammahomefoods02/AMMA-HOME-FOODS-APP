import unittest

from utils.session_version import token_version_matches


class TokenVersionTests(unittest.TestCase):
    def test_legacy_tokens_match_accounts_before_any_reset(self):
        self.assertTrue(token_version_matches(None, None))
        self.assertTrue(token_version_matches(0, 0))

    def test_password_reset_invalidates_pre_reset_token(self):
        self.assertFalse(token_version_matches(0, 1))
        self.assertTrue(token_version_matches(1, 1))

    def test_invalid_versions_fail_closed(self):
        self.assertFalse(token_version_matches("not-a-version", 0))
        self.assertFalse(token_version_matches(0, "not-a-version"))


if __name__ == "__main__":
    unittest.main()
