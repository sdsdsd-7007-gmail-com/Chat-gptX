import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("autopilots_runner", ROOT / "scripts" / "autopilots_runner.py")
runner = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(runner)


def config():
    return json.loads((ROOT / "config" / "autopilots.0.02.example.json").read_text(encoding="utf-8"))


class AutopilotsRunnerTests(unittest.TestCase):
    def test_bounded_profile_is_accepted(self):
        runner.validate_config(config())

    def test_unbounded_perpetual_mode_is_rejected(self):
        value = config()
        value["mode"] = "CONTINUOUS_BACKGROUND_AUTOPILOT"
        with self.assertRaisesRegex(ValueError, "Only bounded scheduled cycles"):
            runner.validate_config(value)

    def test_incomplete_node_register_is_rejected(self):
        value = config()
        value["nodes"] = value["nodes"][:-1]
        with self.assertRaisesRegex(ValueError, "node register"):
            runner.validate_config(value)

    def test_duplicate_node_register_entry_is_rejected(self):
        value = config()
        value["nodes"].append(dict(value["nodes"][0]))
        with self.assertRaisesRegex(ValueError, "exactly once"):
            runner.validate_config(value)

    def test_non_object_expected_metadata_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            config_path = Path(directory) / "config.json"
            queue_path = Path(directory) / "queue.json"
            output_path = Path(directory) / "out"
            config_path.write_text(json.dumps(config()), encoding="utf-8")
            queue_path.write_text(json.dumps([{"doi": "10.1000/example", "expected": "not-an-object"}]), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "expected metadata field must be an object"):
                runner.run_cycle(config_path, queue_path, output_path)

    def test_ledger_detects_tampered_last_record(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "ledger.jsonl"
            runner.append_ledger(path, {"claim": "record one"})
            stored = json.loads(path.read_text(encoding="utf-8"))
            stored["claim"] = "tampered"
            path.write_text(json.dumps(stored) + "\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "hash-chain verification failed"):
                runner.append_ledger(path, {"claim": "record two"})

    def test_ledger_detects_tampered_earlier_record_even_when_last_record_is_intact(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "ledger.jsonl"
            runner.append_ledger(path, {"claim": "record one"})
            runner.append_ledger(path, {"claim": "record two"})
            lines = path.read_text(encoding="utf-8").splitlines()
            first = json.loads(lines[0])
            first["claim"] = "tampered earlier record"
            lines[0] = json.dumps(first)
            path.write_text("\n".join(lines) + "\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "hash-chain verification failed at line 1"):
                runner.append_ledger(path, {"claim": "record three"})

    def test_empty_queue_completes_one_cycle_without_claiming_provider_connections(self):
        with tempfile.TemporaryDirectory() as directory:
            config_path = Path(directory) / "config.json"
            queue_path = Path(directory) / "queue.json"
            output_path = Path(directory) / "out"
            config_path.write_text(json.dumps(config()), encoding="utf-8")
            queue_path.write_text("[]", encoding="utf-8")
            summary, report, ledger = runner.run_cycle(config_path, queue_path, output_path)
            self.assertEqual(summary["run_status"], "COMPLETED_NO_INPUT")
            self.assertEqual(summary["dois_processed"], 0)
            self.assertEqual(summary["blocked_records"], 0)
            self.assertEqual(summary["evidence_ledger_entries"], 0)
            self.assertEqual(summary["nodes"]["NODE_01_SOURCE"], "NO_INPUT_NO_LOOKUP_EXECUTED")
            self.assertEqual(summary["nodes"]["NODE_02_GEMINI"], "MANUAL_REVIEW_REQUIRED_NOT_CONNECTED")
            self.assertEqual(summary["nodes"]["NODE_04_GOVERNANCE"], "NO_LEDGER_RECORDS_NO_APPROVAL")
            self.assertEqual(summary["nodes"]["NODE_PLUS_1_META"], "REPORT_WRITTEN_NO_LEDGER_ENTRIES")
            self.assertEqual(summary["production"], "HOLD")
            self.assertTrue(report.is_file())
            self.assertFalse(ledger.exists())


if __name__ == "__main__":
    unittest.main()
