"""Analytical G06 anchors and deliberate errors in allocation/timing/evidence."""
import json
from pathlib import Path
import unittest
from payment_calculations import calculate, reconcile

BASE=Path(__file__).resolve().parent/'payment-day-triage'

class PaymentChecks(unittest.TestCase):
    def pair(self, variant='base'):
        return json.loads((BASE/f'inputs/{variant}.json').read_text()), json.loads((BASE/f'evidence/results/{variant}.json').read_text())

    def test_analytical_anchors(self):
        rows=calculate()
        self.assertAlmostEqual(rows['base']['annual_cost'],.815)
        self.assertAlmostEqual(rows['stress']['annual_cost'],.41)
        self.assertAlmostEqual(rows['stress']['soft_shortfall']['SETTLEMENT'],15)
        self.assertAlmostEqual(rows['stress']['soft_shortfall']['SUPPLIER'],30)
        self.assertAlmostEqual(rows['stress']['objective_annual'],2.66)
        self.assertEqual(rows['failure']['minimum_hard_gap'],25)

    def test_peak_gap_differs_from_sum(self):
        row=calculate()['stress']['timing']['complete']
        self.assertAlmostEqual(row['maximum_deficit'],45)
        self.assertAlmostEqual(row['sum_deadline_gaps'],70)

    def test_wrong_cost(self):
        i,o=self.pair();o['solve']['totals']['funding_cost_annual']+=.01
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_facility_cannot_pay_payroll(self):
        i,o=self.pair();o['solve']['flows'][0]['source_id']='FACILITY';o['solve']['flows'][0]['use_id']='PAYROLL'
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_tier_three_cannot_displace_tier_two(self):
        i,o=self.pair('stress')
        for f in o['solve']['flows']:
            if f['use_id']=='SETTLEMENT':f['use_id']='SUPPLIER'
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_hard_use_cannot_be_sacrificed(self):
        i,o=self.pair('stress')
        for f in o['solve']['flows']:
            if f['use_id']=='MARGIN':f['nominal']-=1;f['coverage']-=1
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_wrong_priority_stage(self):
        i,o=self.pair('stress');o['solve']['stages'][0]['weighted_shortfall']+=1
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_wrong_idle(self):
        i,o=self.pair();o['solve']['sources'][0]['idle']+=1
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_total_capacity_gap_is_insufficient_diagnostic(self):
        i,o=self.pair('failure');o['solve']['diagnostic']['minimum_hard_gap']=20
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_failure_withholds_plan(self):
        i,o=self.pair('failure');o['solve']['totals']={}
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_wrong_late_margin(self):
        i,o=self.pair()
        next(d for d in o['timing']['complete']['deadlines'] if d['use_id']=='MARGIN')['late']+=1
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_wrong_unallocated_supplier(self):
        i,o=self.pair('stress')
        next(d for d in o['timing']['complete']['deadlines'] if d['use_id']=='SUPPLIER')['unallocated']=0
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_wrong_peak_deficit(self):
        i,o=self.pair('stress');o['timing']['complete']['groups'][0]['maximum_deficit']=70
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_wrong_arrival(self):
        i,o=self.pair();i['timings']['complete']['sources'][1]['available_at']='2026-11-27T10:00:00Z'
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_missing_deadline_cannot_claim_timely(self):
        i,o=self.pair();o['timing']['missing']['timely_coverage']=True
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_mismatched_identity_rejected(self):
        i,o=self.pair();o['timing']['mismatched']['status']='COMPLETE'
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_missing_companion(self):
        i,o=self.pair();del i['timings']['missing'];del o['timing']['missing']
        with self.assertRaises(AssertionError):reconcile(i,o)

    def test_missing_case_in_capture(self):
        from verify_payment import verify_coverage
        c=json.loads((BASE/'evidence/capture.json').read_text());c['cases'].remove('stress:missing')
        with self.assertRaises(AssertionError):verify_coverage(c)

    def test_tampered_image_hash(self):
        from verify_payment import verify_coverage
        c=json.loads((BASE/'evidence/capture.json').read_text());c['screenshots'][0]['sha256']='0'*64
        with self.assertRaises(AssertionError):verify_coverage(c)

if __name__=='__main__':unittest.main()
