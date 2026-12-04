"""Deliberate faults must fail independent G04 reconciliation."""
import json
from pathlib import Path
import unittest
from margin_calculations import reconcile, calculate
BASE=Path(__file__).resolve().parent/'margin-call'
class MarginChecks(unittest.TestCase):
    def pair(self,variant='base'):
        return json.loads((BASE/f'inputs/{variant}.json').read_text()),json.loads((BASE/f'evidence/results/{variant}.json').read_text())
    def test_case_coverage_omission(self):
        from verify_margin import verify_coverage
        c=json.loads((BASE/'evidence/capture.json').read_text());c['cases'].remove('stress:missing')
        with self.assertRaises(AssertionError):verify_coverage(c)
    def test_screenshot_tamper(self):
        from verify_margin import verify_coverage
        c=json.loads((BASE/'evidence/capture.json').read_text());c['screenshots'][0]['sha256']='0'*64
        with self.assertRaises(AssertionError):verify_coverage(c)
    def test_all_books(self):
        rows=calculate();self.assertAlmostEqual(rows['base']['annual_cost'],.42);self.assertAlmostEqual(rows['stress']['annual_cost'],.72);self.assertEqual(rows['failure']['minimum_hard_gap'],60)
    def test_wrong_cost(self):
        i,o=self.pair();o['solve']['totals']['funding_cost_annual']=.43
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_wrong_lane(self):
        i,o=self.pair();o['solve']['flows'][0]['source_id']='FACILITY';o['solve']['flows'][0]['use_id']='SETTLEMENT'
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_wrong_idle(self):
        i,o=self.pair();o['solve']['sources'][0]['idle']+=1
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_wrong_hard_gap(self):
        i,o=self.pair('failure');o['solve']['diagnostic']['minimum_hard_gap']=59
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_failure_has_no_plan(self):
        i,o=self.pair('failure');o['solve']['totals']={}
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_wrong_late_coverage(self):
        i,o=self.pair();o['timing']['complete']['deadlines'][0]['late']+=1
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_wrong_event_deficit(self):
        i,o=self.pair();o['timing']['complete']['groups'][0]['events'][2]['uncovered']+=1
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_wrong_arrival(self):
        i,o=self.pair();i['timings']['complete']['sources'][1]['available_at']='2026-11-27T10:00:00Z'
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_missing_deadline_does_not_mean_zero_gap(self):
        i,o=self.pair();o['timing']['missing']['timely_coverage']=True
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_missing_companion(self):
        i,o=self.pair();del i['timings']['missing'];del o['timing']['missing']
        with self.assertRaises(AssertionError):reconcile(i,o)
    def test_mismatch_not_accepted(self):
        i,o=self.pair();o['timing']['mismatched']['status']='COMPLETE'
        with self.assertRaises(AssertionError):reconcile(i,o)
if __name__=='__main__':unittest.main()
