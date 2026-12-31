"""Gate 2: paste-burst signal. A flag sends the case to a human; it never rejects."""

PASTE_LIMIT = 200  # characters in one insertion


def check_paste(checkpoints):
    """checkpoints: list of dicts, each with 'pasted_chars' (largest single insertion)."""
    largest = max((int(c.get("pasted_chars") or 0) for c in checkpoints), default=0)
    flagged = largest > PASTE_LIMIT
    reason = f"One insertion of {largest} characters (limit {PASTE_LIMIT})" if flagged else ""
    return {"flagged": flagged, "largest_paste": largest, "reason": reason}
