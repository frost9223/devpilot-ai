from unittest import TestCase

from fastapi.testclient import TestClient

from server import app


class ProbeTests(TestCase):
    def setUp(self):
        self.http = TestClient(app)
        self.addCleanup(self.http.close)

    def test_examples_and_boundaries(self):
        cases = [
            (128, {"first": "80", "second": "10"}, "$60.00", "$70.00"),
            (128, {"first": "0.30", "second": "0.1"}, "$0.10", "$0.20"),
            (128, {"first": "1", "second": "999999.99"}, "$0.00", "$0.00"),
            (118, {"first": "49.99"}, "$5.00", "$5.00"),
            (118, {"first": "50"}, "$5.00", "$0.00"),
            (118, {"first": "50.01"}, "$0.00", "$0.00"),
            (125, {"first": ""}, "0", "0"),
            (125, {"first": "0, 2, 9999"}, "3", "10001"),
            (121, {"first": "Straße, Chair, STRASSE", "second": "STRASSE"},
             "['STRASSE']", "['Straße', 'STRASSE']"),
        ]
        for number, payload, before, after in cases:
            with self.subTest(number=number, payload=payload):
                result = self.http.post(f"/api/probe/{number}", json=payload)
                self.assertEqual(result.status_code, 200, result.text)
                self.assertEqual(result.json(), {"actualBefore": before, "actualAfter": after})

    def test_invalid_fields_give_plain_messages(self):
        cases = [
            (128, {"first": "1"}), (128, {"first": "1", "second": "0.001"}),
            (118, {"first": "1000000"}), (118, {"first": "2e3"}),
            (118, {"first": "1", "second": "1"}), (118, {"first": -2}),
            (125, {"first": "2,-1"}), (125, {"first": "10000"}),
            (125, {"first": "1,,3"}), (125, {"first": "1," * 25 + "1"}),
            (121, {"first": "Mug", "second": " "}), (121, {"first": "Mug,", "second": "m"}),
            (121, {"first": "a" * 61, "second": "a"}),
            (121, {"first": "Mug", "second": "a" * 61}),
            (125, {"first": " " * 501}), (125, {"first": "", "extra": ""}),
            (125, {}), (125, []),
        ]
        for number, payload in cases:
            with self.subTest(number=number, payload=payload):
                result = self.http.post(f"/api/probe/{number}", json=payload)
                self.assertEqual(result.status_code, 422)
                self.assertIsInstance(result.json()["detail"], str)

    def test_bad_json_and_unknown_issue(self):
        for raw in (b"{", b" " * 8193):
            result = self.http.post("/api/probe/118", content=raw)
            self.assertEqual(result.status_code, 422)
            self.assertIsInstance(result.json()["detail"], str)
        self.assertEqual(self.http.post("/api/probe/999", json={}).status_code, 404)
