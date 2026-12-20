import unittest
from unittest.mock import patch

import anyio
from fastapi.testclient import TestClient

import lab
import server


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.http = TestClient(server.app)
        self.addCleanup(self.http.close)

    def test_sample_list_and_investigations(self):
        listing = self.http.get("/api/issues")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.json(), lab.list_issues())
        for issue in listing.json():
            number = issue["number"]
            with self.subTest(number=number):
                response = self.http.post(f"/api/investigate/{number}")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), lab.investigate(number))

    def test_unknown_or_malformed_issue(self):
        self.assertEqual(self.http.post("/api/investigate/0").status_code, 404)
        self.assertEqual(self.http.post("/api/investigate/bad").status_code, 422)

    def test_mcp_check(self):
        response = self.http.post("/api/mcp/check")
        self.assertEqual(response.status_code, 200, response.text)
        data = response.json()
        self.assertEqual(data["server"], "devpilot-lab")
        self.assertTrue(data["protocol"])
        self.assertCountEqual(data["tools"], ["list_issues", "get_issue", "investigate"])
        self.assertEqual(data["issue"]["number"], 128)
        self.assertEqual(data["report"], lab.investigate(128))

    def test_busy_mcp_check_does_not_spawn_another_process(self):
        with server._mcp_lock, patch.object(server, "_check_tools") as check:
            self.assertEqual(self.http.post("/api/mcp/check").status_code, 429)
            check.assert_not_awaited()

    def test_failure_and_timeout_release_the_check_lock(self):
        with self.assertLogs("server", level="ERROR"):
            with patch.object(server, "_check_tools", side_effect=OSError("internal")):
                result = self.http.post("/api/mcp/check")
                self.assertEqual(result.status_code, 503)
                self.assertNotIn("internal", result.text)
            with patch.object(server, "_check_tools", side_effect=anyio.sleep_forever):
                with patch.object(server, "MCP_TIMEOUT_SECONDS", 0.02):
                    self.assertEqual(self.http.post("/api/mcp/check").status_code, 503)
        self.assertFalse(server._mcp_lock.locked())
