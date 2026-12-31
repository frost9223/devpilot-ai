"""Guarantees for the local issue demo, independent of the web server."""

import json
from pathlib import Path
from unittest import TestCase

from lab import candidates, investigate, list_issues
from lab.store.checkout import checkout_total as original_checkout_total
from lab.store.shipping import shipping_fee
from lab.store.shipping_before import shipping_fee as original_shipping_fee


class LabTests(TestCase):
    def test_issue_index_has_stable_order_and_isolation(self):
        issues = list_issues()
        self.assertEqual([issue["number"] for issue in issues], [128, 125, 121, 118])
        self.assertEqual(issues, json.loads(json.dumps(issues)))
        issues[0]["title"] = "mutated"
        self.assertEqual(list_issues()[0]["title"], "Discount applied twice at checkout")

    def test_investigations_reproduce_failures_and_pass_the_controls(self):
        cases = {
            128: ("$60.00", "$70.00"),
            125: ("2", "5"),
            121: ("[]", "['Travel Mug']"),
            118: ("$5.00", "$0.00"),
        }
        for number, (observed, expected) in cases.items():
            with self.subTest(number=number):
                report = investigate(number)
                self.assertEqual(report, json.loads(json.dumps(report)))
                checks = report["tests"]
                self.assertEqual([c["before"] for c in checks], [False, True, True, True])
                self.assertTrue(all(c["after"] for c in checks))
                self.assertEqual(checks[0]["actualBefore"], observed)
                self.assertEqual(checks[0]["expected"], expected)
                for check in checks:
                    self.assertEqual(check["actualAfter"], check["expected"])
                self.assertIn("3/4", report["prBody"])
                self.assertIn("4/4", report["prBody"])
                self.assertEqual(report, investigate(number))

    def test_each_patch_targets_the_exact_checked_in_source(self):
        root = Path(__file__).resolve().parents[1]
        for issue in list_issues():
            with self.subTest(number=issue["number"]):
                report = investigate(issue["number"])
                path = report["path"]
                self.assertEqual(path, issue["path"])
                lines = report["diff"].splitlines()
                self.assertEqual(lines[:2], [f"--- a/{path}", f"+++ b/{path}"])
                before = [line[1:] for line in lines[3:] if line.startswith((" ", "-"))]
                self.assertEqual(before, (root / path).read_text().splitlines())
                self.assertTrue(any(line.startswith("+") for line in lines[3:]))

    def test_no_fallback_to_user_supplied_code_or_paths(self):
        for unknown in (0, 999, "128", "../lab/candidates.py"):
            with self.subTest(unknown=unknown), self.assertRaises(KeyError):
                investigate(unknown)

    def test_shipping_fee_one_cent_below_threshold(self):
        self.assertEqual(shipping_fee(4999), 500)

    def test_shipping_is_free_at_threshold(self):
        self.assertEqual(shipping_fee(5000), 0)

    def test_shipping_is_free_one_cent_above_threshold(self):
        self.assertEqual(shipping_fee(5001), 0)

    def test_shipping_changes_only_at_fifty_dollars(self):
        """Compare every whole-cent subtotal from $0 through $100 inclusive."""
        changes = []
        for cents in range(10_001):
            before = original_shipping_fee(cents)
            after = shipping_fee(cents)
            self.assertEqual(after, 500 if cents < 5000 else 0, f"{cents} cents")
            if before != after:
                changes.append((cents, before, after))
        self.assertEqual(changes, [(5000, 500, 0)])

    def test_coupon_applies_once_across_the_zero_floor(self):
        """Compare 10,201 fictional subtotal/coupon pairs from $0 through $1."""
        changed = 0
        for subtotal in range(101):
            for coupon in range(101):
                before = original_checkout_total(subtotal, coupon)
                after = candidates.checkout_total(subtotal, coupon)
                case = f"subtotal={subtotal}, coupon={coupon} cents"
                self.assertEqual(before, max(0, subtotal - 2 * coupon), case)
                self.assertEqual(after, max(0, subtotal - coupon), case)
                # Zero coupons and coupons covering the entire subtotal mask
                # the replayed bug. Every nonzero partial coupon exposes it.
                self.assertEqual(before != after, 0 < coupon < subtotal, case)
                changed += before != after
        self.assertEqual(changed, 4950)

    def test_additional_candidate_boundaries(self):
        self.assertEqual(candidates.checkout_total(150, 1), 149)
        self.assertEqual(candidates.cart_count((0, 8, 2)), 10)
        self.assertEqual(candidates.search(("Straße", "Street"), "STRASSE"), ["Straße"])
        self.assertEqual(shipping_fee(0), 500)
