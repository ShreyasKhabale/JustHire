import unittest
from datetime import datetime, timezone

from backend.app.ai_anti_cheat.paste_flag import check_paste
from backend.app.ai_anti_cheat.viva import changed_rows, score_viva


class PasteFlagTests(unittest.TestCase):
    def test_boundary_and_invalid_telemetry(self):
        self.assertFalse(check_paste([{"pasted_chars": 200}])["flagged"])
        self.assertTrue(check_paste([{"pasted_chars": 201}])["flagged"])

        result = check_paste([{"pasted_chars": "abc"}, {"pasted_chars": -1}])
        self.assertTrue(result["flagged"])
        self.assertEqual(result["invalid_entries"], 2)

    def test_none_means_no_paste_events(self):
        self.assertEqual(check_paste(None)["largest_paste"], 0)


class VivaDiffTests(unittest.TestCase):
    def test_private_values_are_never_exposed(self):
        before = """id,name,email,city,score
1,Asha Patil,asha@example.com,Pune,10
"""
        after = """id,name,email,city,score
1,Asha Changed,new@example.com,Mumbai,11
"""
        changes = changed_rows(before, after)
        self.assertIn(
            {"id": "1", "type": "private_change", "columns": ["city", "email", "name"]},
            changes,
        )
        self.assertTrue(all("before" not in c and "after" not in c for c in changes))

    def test_added_and_removed_rows_are_detected(self):
        before = """id,name,score
1,Asha,10
2,Rahul,20
"""
        after = """id,name,score
1,Asha,15
3,Neha,30
"""
        changes = changed_rows(before, after)
        self.assertIn({"id": "2", "type": "removed"}, changes)
        self.assertIn({"id": "3", "type": "added"}, changes)
        self.assertIn(
            {"id": "1", "type": "modified", "column": "score", "before": "10", "after": "15"},
            changes,
        )

    def test_duplicate_ids_are_tracked_by_occurrence(self):
        before = """id,score
1,10
1,20
"""
        after = """id,score
1,10
1,25
1,30
"""
        changes = changed_rows(before, after)
        self.assertIn({"id": "1", "type": "added"}, changes)
        self.assertIn(
            {"id": "1", "type": "modified", "column": "score", "before": "20", "after": "25"},
            changes,
        )

    def test_viva_uses_server_side_elapsed_time_when_started_at_is_given(self):
        start = datetime(2027, 1, 1, 10, 0, tzinfo=timezone.utc)
        now = datetime(2027, 1, 1, 10, 1, 31, tzinfo=timezone.utc)

        result = score_viva(
            ["Q1"],
            ["This is a sufficiently long answer."],
            "id,score\n1,10\n",
            "id,score\n1,11\n",
            started_at=start,
            now=now,
        )
        self.assertEqual(result["status"], "FLAGGED")
        self.assertEqual(result["method"], "timer")

    def test_viva_accepts_valid_server_side_elapsed_time_without_llm(self):
        start = datetime(2027, 1, 1, 10, 0, tzinfo=timezone.utc)
        now = datetime(2027, 1, 1, 10, 1, tzinfo=timezone.utc)

        result = score_viva(
            ["Q1"],
            ["This is a sufficiently long answer."],
            "id,score\n1,10\n",
            "id,score\n1,11\n",
            started_at=start,
            now=now,
        )
        self.assertEqual(result["status"], "CLEAN")
        self.assertEqual(result["method"], "template")


    def test_invalid_viva_payload_is_flagged_instead_of_crashing(self):
        result = score_viva(
            None,
            None,
            "id,score\\n1,10\\n",
            "id,score\\n1,11\\n",
            seconds_taken=10,
        )
        self.assertEqual(result["status"], "FLAGGED")
        self.assertEqual(result["method"], "rule")


if __name__ == "__main__":
    unittest.main()


    def test_invalid_viva_payload_is_flagged_instead_of_crashing(self):
        result = score_viva(
            None,
            None,
            "id,score\\n1,10\\n",
            "id,score\\n1,11\\n",
            seconds_taken=10,
        )
        self.assertEqual(result["status"], "FLAGGED")
        self.assertEqual(result["method"], "rule")
