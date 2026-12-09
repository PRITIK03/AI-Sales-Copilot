"""Tests for outreach actions: feedback loop, email sending, CRM push.

All offline — providers are mocked; feedback/sent-email rows use the real
SQLite helpers.

Run: pytest tests/test_outreach_actions.py -v
"""

import sys
from pathlib import Path
from unittest.mock import patch

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from fastapi.testclient import TestClient

import main

client = TestClient(main.app)


# ---- feedback ----

def test_feedback_roundtrip():
    resp = client.post(
        "/outreach/feedback",
        json={"run_id": None, "company_name": "TestCo", "rating": "up", "comment": "great hook"},
    )
    assert resp.status_code == 200
    assert resp.json()["ok"] is True

    listing = client.get("/outreach/feedback").json()
    assert listing["totals"].get("up", 0) >= 1
    assert any(e["company_name"] == "TestCo" for e in listing["entries"])


def test_feedback_rejects_bad_rating():
    resp = client.post("/outreach/feedback", json={"rating": "meh"})
    assert resp.status_code == 422


# ---- email ----

def test_send_email_unconfigured_503():
    with patch("main.email_configured", return_value=False):
        resp = client.post(
            "/outreach/send",
            json={"to": "a@b.com", "subject": "s", "body": "b"},
        )
    assert resp.status_code == 503
    assert "RESEND_API_KEY" in resp.json()["detail"]


def test_send_email_success_records_row():
    with patch("main.email_configured", return_value=True), \
         patch("main.send_email", return_value="resend") as mock_send:
        resp = client.post(
            "/outreach/send",
            json={"to": "ceo@acme.com", "subject": "Hello", "body": "Hi there",
                  "company_name": "Acme"},
        )
    assert resp.status_code == 200
    assert resp.json() == {"status": "sent", "provider": "resend"}
    mock_send.assert_called_once_with("ceo@acme.com", "Hello", "Hi there")


def test_send_email_provider_failure_502():
    from services.email_service import EmailSendError

    with patch("main.email_configured", return_value=True), \
         patch("main.send_email", side_effect=EmailSendError("provider down")):
        resp = client.post(
            "/outreach/send",
            json={"to": "ceo@acme.com", "subject": "Hello", "body": "Hi"},
        )
    assert resp.status_code == 502
    assert "provider down" not in resp.json()["detail"]
    assert "could not be confirmed" in resp.json()["detail"]


def test_send_email_invalid_recipient_422():
    resp = client.post(
        "/outreach/send",
        json={"to": "not-an-email", "subject": "s", "body": "b"},
    )
    assert resp.status_code == 422


# ---- email service unit tests ----

def test_email_service_invalid_recipient_raises():
    from services.email_service import send_email, EmailSendError

    try:
        send_email("nope", "s", "b")
        raised = False
    except EmailSendError:
        raised = True
    assert raised


def test_email_service_resend_success():
    import services.email_service as es

    mock_resp = type("R", (), {"status_code": 200, "text": '{"id":"x"}'})()
    with patch.dict("os.environ", {"RESEND_API_KEY": "test-key"}), \
         patch.object(es.requests, "post", return_value=mock_resp) as mock_post:
        provider = es.send_email("a@b.com", "Sub", "Body")
    assert provider == "resend"
    assert mock_post.call_args.kwargs["headers"]["Authorization"] == "Bearer test-key"


def test_email_service_resend_http_error():
    import services.email_service as es

    mock_resp = type("R", (), {"status_code": 422, "text": "validation failed"})()
    with patch.dict("os.environ", {"RESEND_API_KEY": "test-key"}), \
         patch.object(es.requests, "post", return_value=mock_resp):
        try:
            es.send_email("a@b.com", "Sub", "Body")
            raised = False
        except es.EmailSendError:
            raised = True
    assert raised


def test_email_service_smtp_success():
    import services.email_service as es
    import smtplib

    sent = {}

    class FakeSMTP:
        def __init__(self, host, port, timeout=None):
            sent["host"] = host
        def __enter__(self):
            return self
        def __exit__(self, *a):
            return False
        def ehlo(self):
            pass
        def starttls(self, *, context):
            assert context.check_hostname
            sent["tls"] = True
        def login(self, user, password):
            sent["user"] = user
        def send_message(self, msg):
            sent["msg"] = msg

    env = {"SMTP_HOST": "smtp.test.com", "SMTP_PASS": "pw", "SMTP_USER": "me@test.com"}
    with patch.dict("os.environ", env, clear=False), \
         patch.object(es.smtplib, "SMTP", FakeSMTP):
        provider = es.send_email("a@b.com", "Sub", "Body")
    assert provider == "smtp"
    assert sent["host"] == "smtp.test.com"
    assert sent["user"] == "me@test.com"
    assert sent["msg"]["To"] == "a@b.com"


def test_smtp_tls_failure_never_authenticates_or_sends():
    import services.email_service as es
    from unittest.mock import MagicMock
    import pytest

    server = MagicMock()
    server.starttls.side_effect = es.smtplib.SMTPNotSupportedError("STARTTLS unavailable")
    connection = MagicMock()
    connection.__enter__.return_value = server
    with patch.dict("os.environ", {"SMTP_HOST": "smtp.example.com", "SMTP_PASS": "test-only", "SMTP_USER": "test@example.com"}, clear=True), \
         patch.object(es.smtplib, "SMTP", return_value=connection):
        with pytest.raises(es.EmailSendError):
            es.send_email("recipient@example.com", "Subject", "Body")
    server.login.assert_not_called()
    server.send_message.assert_not_called()


# ---- CRM ----

def test_crm_push_unconfigured_503():
    with patch("main.crm_configured", return_value=False):
        resp = client.post("/crm/push", json={"company_name": "Acme"})
    assert resp.status_code == 503
    assert "HUBSPOT_TOKEN" in resp.json()["detail"]


def test_crm_push_no_run_404():
    with patch("main.crm_configured", return_value=True), \
         patch("main.get_recent_runs", return_value=[]):
        resp = client.post("/crm/push", json={"company_name": "GhostCo"})
    assert resp.status_code == 404


def test_crm_push_success_uses_latest_run():
    run = {
        "id": 7,
        "company_name": "Acme",
        "summary": "Acme makes rockets.",
        "lead_score": {"score": 85, "reasoning": ["r"], "recommended_action": "call"},
        "outreach": {"subject": "s", "body": "b", "tone": "t"},
    }
    with patch("main.crm_configured", return_value=True), \
         patch("main.get_recent_runs", return_value=[run]), \
         patch("main.push_research", return_value={"company_id": "123", "created": True, "note_attached": True}) as mock_push:
        resp = client.post("/crm/push", json={"company_name": "acme"})

    assert resp.status_code == 200
    assert resp.json()["company_id"] == "123"
    mock_push.assert_called_once()
    assert mock_push.call_args.kwargs["summary"] == "Acme makes rockets."


def test_crm_push_hubspot_error_502():
    from services.crm_service import CRMPushError

    run = {"id": 7, "company_name": "Acme", "summary": "s", "lead_score": None, "outreach": None}
    with patch("main.crm_configured", return_value=True), \
         patch("main.get_recent_runs", return_value=[run]), \
         patch("main.push_research", side_effect=CRMPushError("hubspot 500")):
        resp = client.post("/crm/push", json={"company_name": "Acme"})
    assert resp.status_code == 502
    assert "hubspot 500" not in resp.json()["detail"]


# ---- integrations status ----

def test_integrations_status_flags():
    with patch("main.email_configured", return_value=True), \
         patch("main.crm_configured", return_value=False):
        resp = client.get("/integrations")
    assert resp.status_code == 200
    assert resp.json() == {"email": True, "crm": False}
