import ast
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
AUTH_PATH = ROOT / "backend" / "routes" / "auth.py"
APP_PATH = ROOT / "backend" / "app.py"

class SecurityContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.auth_source = AUTH_PATH.read_text(encoding="utf-8")
        cls.auth_tree = ast.parse(cls.auth_source)
        cls.app_source = APP_PATH.read_text(encoding="utf-8")
        cls.app_tree = ast.parse(cls.app_source)

    def test_legacy_direct_signup_is_retired(self):
        signup = next(node for node in self.auth_tree.body if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name == "signup")
        calls = [node for node in signup.decorator_list if isinstance(node, ast.Call)]
        route = next(node for node in calls if isinstance(node.func, ast.Attribute) and node.func.attr == "post")
        self.assertTrue(any(keyword.arg == "include_in_schema" and isinstance(keyword.value, ast.Constant) and keyword.value.value is False for keyword in route.keywords))
        self.assertTrue(any(isinstance(node, ast.Raise) and isinstance(node.exc, ast.Call) and isinstance(node.exc.func, ast.Name) and node.exc.func.id == "HTTPException" and any(keyword.arg == "status_code" and isinstance(keyword.value, ast.Constant) and keyword.value.value == 410 for keyword in node.exc.keywords) for node in ast.walk(signup)))
        self.assertFalse(any(isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr == "insert_one" for node in ast.walk(signup)))

    def test_auth_responses_are_marked_no_store(self):
        self.assertIn('if request.url.path.startswith("/auth/"):', self.app_source)
        self.assertIn('response.headers["Cache-Control"] = "no-store"', self.app_source)

    def test_baseline_security_headers_are_configured(self):
        self.assertIn('response.headers["X-Content-Type-Options"] = "nosniff"', self.app_source)
        self.assertIn('response.headers["X-Frame-Options"] = "DENY"', self.app_source)
        self.assertIn('response.headers["Permissions-Policy"]', self.app_source)
        self.assertIn('response.headers["Strict-Transport-Security"]', self.app_source)

    def test_password_reset_invalidates_existing_jwts(self):
        self.assertIn('"$inc": {"token_version": 1}', self.auth_source)
        self.assertIn('"token_version": int(user.get("token_version", 0) or 0)', self.auth_source)
        middleware = (ROOT / "backend" / "middleware" / "auth_middleware.py").read_text(encoding="utf-8")
        self.assertIn('payload.get("token_version", 0)', middleware)
        self.assertIn('account.get("token_version", 0)', middleware)

if __name__ == "__main__":
    unittest.main()
