"""Four synthetic candidates. No real people. Scores are NOT stored: the scorer computes them."""
import csv
import io
import json
from pathlib import Path

HERE = Path(__file__).parent
INPUT = (HERE / "task_input.csv").read_text()
EXPECTED = (HERE / "task_expected.csv").read_text()


def _variant(keep_original=(), keep_duplicates=False):
    """Cleaned CSV with chosen columns left unfixed."""
    good = list(csv.DictReader(io.StringIO(EXPECTED)))
    raw = list(csv.DictReader(io.StringIO(INPUT)))
    first = {}
    for row in raw:
        first.setdefault(row["id"], row)
    rows = [{**g, **{c: first[g["id"]][c] for c in keep_original}} for g in good]
    if keep_duplicates:
        rows += [rows[1], rows[2]]
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=list(good[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return out.getvalue()


def _candidate(token, name, college, gpa, resume_rank, final_csv, pastes, answers):
    return {"anon_token": token, "name": name, "college": college, "gpa": gpa,
            "resume_rank": resume_rank, "final_csv": final_csv,
            "checkpoints": [{"content": final_csv if i == len(pastes) - 1 else INPUT,
                             "pasted_chars": p} for i, p in enumerate(pastes)],
            "viva_answers": answers}


def get_candidates():
    good_answers = [
        "I removed rows that repeated the same id and details.",
        "I converted every date to the year month day format.",
        "I compared each column with the rules after cleaning."]
    fair_answers = [
        "I deleted the rows that appeared twice in data.",
        "I made the names and emails consistent and lowercase.",
        "I looked through the table once before submitting it."]
    full = _variant()
    return [
        _candidate("CAND-A19F", "Demo Candidate A", "Demo Unranked College", 7.4, 3,
                   full, [0, 12, 0, 8], good_answers),
        _candidate("CAND-B42C", "Demo Candidate B", "Demo Elite Institute", 9.1, 1,
                   _variant(keep_original=("signup_date", "city")), [0, 5, 0], fair_answers),
        _candidate("CAND-C87D", "Demo Candidate C", "Demo City College", 8.2, 2,
                   full, [len(full)], ["ai did", "not sure", "it was wrong"]),
        _candidate("CAND-D04E", "Demo Candidate D", "Demo District College", 7.9, 4,
                   _variant(keep_original=("signup_date",)), [0, 0, 15], good_answers),
    ]


if __name__ == "__main__":
    print(json.dumps(get_candidates(), indent=2))
