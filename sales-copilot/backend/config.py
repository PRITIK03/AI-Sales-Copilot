import os
import sys
from pathlib import Path

_PYDEPS = Path(__file__).resolve().parent / "_pydeps"
if _PYDEPS.is_dir() and os.getenv("USE_VENDORED_DEPS") == "1":
    _pydeps_str = str(_PYDEPS)
    if _pydeps_str not in sys.path:
        sys.path.insert(0, _pydeps_str)

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent / ".env")


class ConfigError(Exception):
    pass


PROVIDER_KEYS = [
    "OPENROUTER_API_KEY",
    "TAVILY_API_KEY",
    "NEWSAPI_KEY",
]


# The demo and health endpoints must boot without any paid provider keys.
# Live research checks availability at the request boundary.
CONFIG = {key: os.getenv(key, "").strip() for key in PROVIDER_KEYS}
OPENROUTER_API_KEY = CONFIG["OPENROUTER_API_KEY"]
TAVILY_API_KEY = CONFIG["TAVILY_API_KEY"]
NEWSAPI_KEY = CONFIG["NEWSAPI_KEY"]
APP_ENV = os.getenv("APP_ENV", "development")
APP_API_KEY = os.getenv("APP_API_KEY", "").strip()
if APP_API_KEY and len(APP_API_KEY) < 32:
    raise ConfigError("APP_API_KEY must have at least 32 characters")
LIVE_RESEARCH_READY = bool(OPENROUTER_API_KEY and TAVILY_API_KEY)

OPENROUTER_MODEL = (
    os.getenv("OPENROUTER_MODEL")
    or os.getenv("LLM_MODEL")
    or "openrouter/free"
).strip()
OPENROUTER_BASE_URL = (
    os.getenv("OPENROUTER_BASE_URL") or "https://openrouter.ai/api/v1"
).strip().rstrip("/")

# Free OpenRouter models (identifiable by ":free" suffix or "openrouter/free")
# typically reject response_format=json_object, causing with_structured_output
# to fail every time. We detect this and skip straight to the fallback path.
SUPPORTS_STRUCTURED_OUTPUT = not (
    OPENROUTER_MODEL.endswith(":free") or OPENROUTER_MODEL == "openrouter/free"
)

# ---------------------------------------------------------------- security

# CORS: explicit allow-list instead of "*". Comma-separated origins in env.
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if o.strip()
]

# Simple in-process rate limiting for research endpoints.
# 0 disables the limiter entirely.
RATE_LIMIT_RESEARCH_MAX = int(os.getenv("RATE_LIMIT_RESEARCH_MAX", "10"))
RATE_LIMIT_RESEARCH_WINDOW_SECONDS = int(os.getenv("RATE_LIMIT_RESEARCH_WINDOW_SECONDS", "60"))
