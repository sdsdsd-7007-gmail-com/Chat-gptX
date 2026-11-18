import unittest
from scripts.proactive_scenarios import generate_scenarios

class ProactiveScenarioTests(unittest.TestCase):
    def test_four_preventive_scenarios_are_always_present(self):
        result = generate_scenarios([])
        self.assertEqual(len(result), 4)
        self.assertTrue(all(item["state"] == "PROACTIVE_HYPOTHESIS" for item in result))
        self.assertTrue(all(item["observed_in_cycle"] is False for item in result))

    def test_metadata_mismatch_triggers_claim_quarantine_scenario(self):
        result = generate_scenarios([{"status": "METADATA_MISMATCH"}])
        triggered = [item for item in result if item["state"] == "TRIGGERED"]
        self.assertEqual([item["scenario_id"] for item in triggered], ["QQQ-SCN-E01"])
        self.assertEqual(triggered[0]["decision"], "BLOCK_AFFECTED_CLAIM")

    def test_api_failure_triggers_hold_not_negative_finding(self):
        result = generate_scenarios([{"status": "REGISTRY_API_ERROR"}])
        triggered = [item for item in result if item["state"] == "TRIGGERED"]
        self.assertIn("QQQ-SCN-E02", [item["scenario_id"] for item in triggered])
        self.assertEqual(next(x for x in triggered if x["scenario_id"] == "QQQ-SCN-E02")["decision"], "HOLD_AFFECTED_RECORD")

    def test_retraction_notice_triggers_publication_integrity_review(self):
        result = generate_scenarios([{"status": "RETRACTION_RECORDED"}])
        self.assertIn("QQQ-SCN-E03", [item["scenario_id"] for item in result])

if __name__ == "__main__":
    unittest.main()
