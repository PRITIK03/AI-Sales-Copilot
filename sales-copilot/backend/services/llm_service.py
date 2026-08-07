import time
import requests

from config import OPENROUTER_API_KEY, OPENROUTER_MODEL, OPENROUTER_BASE_URL


class LLMServiceError(Exception):
    pass


DEFAULT_MODEL = OPENROUTER_MODEL
OPENROUTER_URL = f"{OPENROUTER_BASE_URL}/chat/completions"
TIMEOUT = 10
# MAX_RETRIES = total number of attempts (including the first one)
# that call_llm() will make before giving up.
MAX_RETRIES = 2


def call_llm(prompt: str, system: str = "", model: str = DEFAULT_MODEL) -> str:
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.2,
    }

    last_error = None
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            resp = requests.post(
                OPENROUTER_URL,
                headers=headers,
                json=payload,
                timeout=TIMEOUT,
            )
            resp.raise_for_status()
            data = resp.json()
            choices = data.get("choices") or []
            if not choices:
                raise LLMServiceError("OpenRouter returned no choices")
            content = choices[0].get("message", {}).get("content")
            if not content:
                raise LLMServiceError("OpenRouter returned empty content")
            return content.strip()
        except (requests.RequestException, ValueError, KeyError, IndexError) as e:
            last_error = f"[attempt {attempt}/{MAX_RETRIES}] {type(e).__name__}: {e}"
            if attempt < MAX_RETRIES:
                time.sleep(1)
            continue

    raise LLMServiceError(
        f"LLM call failed after {MAX_RETRIES} attempts. Last error: {last_error}"
    )


def get_langchain_chat_model(model: str = DEFAULT_MODEL, temperature: float = 0.2):
    """Return a LangChain ChatOpenAI bound to OpenRouter for structured output support.

    Note on max_retries: OpenAI SDK's max_retries means retries AFTER the first
    attempt. We set it to MAX_RETRIES - 1 so total attempts = MAX_RETRIES,
    matching call_llm()'s behavior.
    """
    from langchain_openai import ChatOpenAI

    return ChatOpenAI(
        model=model,
        temperature=temperature,
        api_key=OPENROUTER_API_KEY,
        base_url=OPENROUTER_BASE_URL,
        timeout=TIMEOUT,
        max_retries=MAX_RETRIES - 1,
    )
