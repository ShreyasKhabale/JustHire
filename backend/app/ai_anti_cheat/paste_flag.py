"""Gate 2: paste-burst signal.

A flag sends the case to a human; it never rejects a candidate.
Telemetry is treated as a risk signal, not proof of cheating.
"""

PASTE_LIMIT = 200


def _as_non_negative_int(value):
    if value is None or value == "":
        return 0
    parsed = int(value)
    if parsed < 0:
        raise ValueError("pasted_chars must be non-negative")
    return parsed


def check_paste(checkpoints):
    """Validate checkpoint telemetry and return the paste-burst risk signal."""
    if checkpoints is None:
        checkpoints = []
    if not isinstance(checkpoints, list):
        raise TypeError("checkpoints must be a list")

    largest = 0
    invalid = 0

    for checkpoint in checkpoints:
        if not isinstance(checkpoint, dict):
            invalid += 1
            continue
        try:
            pasted_chars = _as_non_negative_int(checkpoint.get("pasted_chars", 0))
        except (TypeError, ValueError):
            invalid += 1
            continue
        largest = max(largest, pasted_chars)

    reasons = []
    if largest > PASTE_LIMIT:
        reasons.append(f"One insertion of {largest} characters (limit {PASTE_LIMIT})")
    if invalid:
        reasons.append(f"{invalid} invalid paste telemetry entr{'y' if invalid == 1 else 'ies'}")

    return {
        "flagged": bool(reasons),
        "largest_paste": largest,
        "invalid_entries": invalid,
        "reason": "; ".join(reasons),
    }
