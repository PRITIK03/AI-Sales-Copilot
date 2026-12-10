"""CSV formatting for research history exports."""

import csv
import io
from typing import Any


HEADERS = [
    "company_name", "created_at", "mode", "score", "recommended_action",
    "icp_fit", "email_subject", "signals", "error",
]


def csv_safe(value: Any) -> Any:
    """Prevent spreadsheet formula execution when a CSV is opened."""
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@", "\t", "\r", "\n")):
        return "'" + value
    return value


def research_history_csv(runs: list[dict]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(HEADERS)
    for run in runs:
        lead = run.get("lead_score") or {}
        outreach = run.get("outreach") or {}
        signals = ", ".join(sorted({
            signal.get("signal_type", "other")
            for signal in (run.get("signals") or [])
        })) or None
        writer.writerow([csv_safe(value) for value in [
            run.get("company_name"), run.get("created_at"), run.get("mode"),
            lead.get("score"), lead.get("recommended_action"), lead.get("icp_fit"),
            outreach.get("subject"), signals, run.get("error"),
        ]])
    return buffer.getvalue()
