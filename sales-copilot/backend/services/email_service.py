"""Outreach email sending.

Two optional providers, selected by environment:
  - RESEND_API_KEY                    -> Resend HTTP API (preferred, simplest)
  - SMTP_HOST/SMTP_USER/SMTP_PASS     -> classic SMTP (e.g. Gmail app password)

When neither is configured the service raises EmailNotConfiguredError and
the API returns a clean 503 telling the user how to enable it — the rest
of the app works unchanged without email.

Env:
  RESEND_API_KEY
  SMTP_HOST, SMTP_PORT (default 587), SMTP_USER, SMTP_PASS, EMAIL_FROM
"""

from __future__ import annotations

import logging
import os
import smtplib
import ssl
from email.message import EmailMessage

import requests

logger = logging.getLogger(__name__)

RESEND_URL = "https://api.resend.com/emails"


class EmailNotConfiguredError(Exception):
    """Raised when no email provider is configured."""


class EmailSendError(Exception):
    """Raised when the provider rejects or fails the send."""


def _resend_from_address() -> str:
    return os.getenv("EMAIL_FROM", "onboarding@resend.dev")


def _smtp_from_address() -> str:
    return os.getenv("EMAIL_FROM") or os.getenv("SMTP_USER") or ""


def email_configured() -> bool:
    if os.getenv("RESEND_API_KEY"):
        return True
    return bool(os.getenv("SMTP_HOST") and os.getenv("SMTP_PASS"))


def send_email(to: str, subject: str, body: str) -> str:
    """Send a plain-text email. Returns the provider used. Never returns
    on failure — raises EmailNotConfiguredError / EmailSendError instead."""
    to_clean = (to or "").strip()
    if not to_clean or "@" not in to_clean:
        raise EmailSendError(f"invalid recipient: {to_clean!r}")

    if os.getenv("RESEND_API_KEY"):
        return _send_via_resend(to_clean, subject, body)
    if os.getenv("SMTP_HOST") and os.getenv("SMTP_PASS"):
        return _send_via_smtp(to_clean, subject, body)
    raise EmailNotConfiguredError(
        "Email sending is not configured. Set RESEND_API_KEY (or SMTP_HOST + "
        "SMTP_USER + SMTP_PASS + EMAIL_FROM) in backend/.env to enable it."
    )


def _send_via_resend(to: str, subject: str, body: str) -> str:
    try:
        resp = requests.post(
            RESEND_URL,
            headers={
                "Authorization": f"Bearer {os.environ['RESEND_API_KEY']}",
                "Content-Type": "application/json",
            },
            json={
                "from": _resend_from_address(),
                "to": [to],
                "subject": subject,
                "text": body,
            },
            timeout=15,
        )
        if resp.status_code >= 400:
            raise EmailSendError(f"Resend error HTTP {resp.status_code}: {resp.text[:200]}")
        return "resend"
    except requests.RequestException as e:
        raise EmailSendError(f"Resend request failed: {type(e).__name__}: {e}") from e


def _send_via_smtp(to: str, subject: str, body: str) -> str:
    try:
        host = os.environ["SMTP_HOST"]
        port = int(os.getenv("SMTP_PORT", "587"))
        user = os.getenv("SMTP_USER") or ""
        password = os.environ["SMTP_PASS"]
        from_addr = _smtp_from_address()
        if not from_addr:
            raise EmailSendError("EMAIL_FROM or SMTP_USER required for SMTP sending")

        msg = EmailMessage()
        msg["From"] = from_addr
        msg["To"] = to
        msg["Subject"] = subject
        msg.set_content(body)

        with smtplib.SMTP(host, port, timeout=20) as server:
            server.ehlo()
            # Never authenticate or send after an unsuccessful TLS upgrade.
            server.starttls(context=ssl.create_default_context())
            server.ehlo()
            if user:
                server.login(user, password)
            server.send_message(msg)
        return "smtp"
    except EmailSendError:
        raise
    except (smtplib.SMTPException, OSError, KeyError, ValueError) as e:
        raise EmailSendError(f"SMTP send failed: {type(e).__name__}: {e}") from e
