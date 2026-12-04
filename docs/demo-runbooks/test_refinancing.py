"""Independent documentation checks: numerical errors, maturity gates and missing evidence."""
import json
from pathlib import Path
import unittest
from refinancing_calculations import reconcile_book, reconcile_resilience, calculate

HERE = Path(__file__).resolve().parent


def case(pack='repo-refinancing', variant='base'):
    p = HERE / pack
    return (json.loads((p / f'inputs/{variant}.json').read_text()),
            json.loads((p / f'evidence/results/{variant}.json').read_text()))


class RefinancingTests(unittest.TestCase):
    def test_exact_books_and_retention_results(self):
        rows = calculate()
        self.assertEqual(rows['repo-refinancing']['books']['failure']['minimum_hard_gap'], 55)
        self.assertEqual(rows['repo-maturity-cliff']['books']['failure']['minimum_hard_gap'], 40)
        self.assertEqual(rows['repo-refinancing']['companions']['base']['complete']['minimum_hard_gap'], 30)
        self.assertEqual(rows['repo-maturity-cliff']['companions']['stress']['complete']['funding_cost_annual'], 1.24)

    def test_reject_wrong_cost(self):
        i, r = case(); r['solve']['totals']['funding_cost_annual'] += .01
        with self.assertRaises(AssertionError): reconcile_book(i['solve_request'], r['solve'], 'repo-refinancing')

    def test_reject_denied_flow(self):
        i, r = case(); r['solve']['flows'][0]['source_id'] = 'REPO'
        with self.assertRaises(AssertionError): reconcile_book(i['solve_request'], r['solve'], 'repo-refinancing')

    def test_reject_diagnostic_as_allocation(self):
        i, r = case(variant='failure'); r['solve']['totals'] = {'coverage': 55}
        with self.assertRaises(AssertionError): reconcile_book(i['solve_request'], r['solve'], 'repo-refinancing')

    def test_reject_wrong_gap(self):
        i, r = case(variant='failure'); r['solve']['diagnostic']['minimum_hard_gap'] -= 1
        with self.assertRaises(AssertionError): reconcile_book(i['solve_request'], r['solve'], 'repo-refinancing')

    def test_reject_wrong_ladder(self):
        i, r = case(); r['resilience']['complete']['resilience']['ladder'][2]['capacity'] -= 10
        with self.assertRaises(AssertionError): reconcile_resilience(i['resilience_requests']['complete'], r['resilience']['complete'], 'repo-refinancing')

    def test_reject_automatic_loss_of_unselected_facility(self):
        i, r = case('repo-maturity-cliff'); row = r['resilience']['horizon-7']['resilience']['sources'][1]
        self.assertEqual(row['source_id'], 'FACILITY'); row['capacity_after_scenario'] = 0
        with self.assertRaises(AssertionError): reconcile_resilience(i['resilience_requests']['horizon-7'], r['resilience']['horizon-7'], 'repo-maturity-cliff')

    def test_reject_missing_date_invented_as_next_day(self):
        i, r = case(); r['resilience']['missing']['resilience']['totals']['unknown_maturity_capacity'] = 0
        with self.assertRaises(AssertionError): reconcile_resilience(i['resilience_requests']['missing'], r['resilience']['missing'], 'repo-refinancing')

    def test_horizon_only_changes_selected_matured_sources(self):
        rows = calculate()['repo-maturity-cliff']['companions']['stress']
        self.assertEqual(rows['facility-day-1']['funding_cost_annual'], .925)
        self.assertEqual(rows['facility-day-7']['minimum_hard_gap'], 50)
        self.assertEqual(rows['horizon-7']['capacity_after']['FACILITY'], 90)

    def test_capture_cannot_omit_a_sensitivity_case(self):
        from verify_refinancing import verify_capture
        c = json.loads((HERE / 'repo-refinancing/evidence/capture.json').read_text())
        c['cases'].remove('base:retention-50')
        with self.assertRaises(AssertionError): verify_capture('repo-refinancing', c)

    def test_manifest_detects_changed_asset(self):
        from verify_pilot import validate_files
        import tempfile
        import hashlib
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp); f = p / 'image.png'; f.write_bytes(b'checked')
            entries = [{'path':'image.png','sha256':hashlib.sha256(f.read_bytes()).hexdigest()}]
            f.write_bytes(b'changed')
            with self.assertRaises(AssertionError): validate_files(p, entries, p)

    def test_missing_or_extra_companion_rejected(self):
        from refinancing_calculations import require_cases
        i, r = case(); del r['resilience']['missing']
        with self.assertRaises(AssertionError): require_cases(i, r, 'repo-refinancing', 'base')


if __name__ == '__main__': unittest.main()
