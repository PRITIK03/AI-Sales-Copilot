import os
import sys
from pathlib import Path

_PYDEPS = Path(__file__).resolve().parent / "_pydeps"
if _PYDEPS.is_dir():
    _pydeps_str = str(_PYDEPS)
    if _pydeps_str not in sys.path:
        sys.path.insert(0, _pydeps_str)

from dotenv import load_dotenv

load_dotenv()


class ConfigError(Exception):
    pass


REQUIRED_KEYS = [
    "OPENROUTER_API_KEY",
    "TAVILY_API_KEY",
    "NEWSAPI_KEY",
]


def _load_config() -> dict:
    missing = []
    config = {}
    for key in REQUIRED_KEYS:
        value = os.getenv(key)
        if not value:
            missing.append(key)
        else:
            config[key] = value
    if missing:
        joined = ", ".join(missing)
        print(
            f"[CONFIG ERROR] Missing required environment variable(s): {joined}.\n"
            "Copy .env.example to .env and fill in the values. See .env.example for signup links.",
            file=sys.stderr,
        )
        raise ConfigError(f"Missing required env vars: {joined}")
    return config


CONFIG = _load_config()

OPENROUTER_API_KEY = CONFIG["OPENROUTER_API_KEY"]
TAVILY_API_KEY = CONFIG["TAVILY_API_KEY"]
NEWSAPI_KEY = CONFIG["NEWSAPI_KEY"]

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
