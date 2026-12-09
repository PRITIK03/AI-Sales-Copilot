"""Simple in-process rate limiting for research endpoints.

Token-bucket over a sliding window, thread-safe, zero dependencies.
Single-process scope (matches the SQLite deployment target) — for
multi-replica deployments swap in a Redis-backed limiter behind the
same interface.

Env knobs (see config.py):
  RATE_LIMIT_RESEARCH_MAX             max requests per window (0 = disabled)
  RATE_LIMIT_RESEARCH_WINDOW_SECONDS  window length in seconds
"""

from __future__ import annotations

import threading
import time
from math import ceil
from collections import deque
from typing import Deque

from config import RATE_LIMIT_RESEARCH_MAX, RATE_LIMIT_RESEARCH_WINDOW_SECONDS


class RateLimiter:
    """Sliding-window limiter. check() returns True when the call is allowed."""

    def __init__(self, max_requests: int, window_seconds: float):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._events: Deque[float] = deque()
        self._lock = threading.Lock()

    @property
    def enabled(self) -> bool:
        return self.max_requests > 0

    def check(self) -> bool:
        """Record one call if under the limit; return False (and record
        nothing) when the caller is over the limit."""
        if not self.enabled:
            return True
        with self._lock:
            now = time.monotonic()
            while self._events and now - self._events[0] >= self.window_seconds:
                self._events.popleft()
            if len(self._events) >= self.max_requests:
                return False
            self._events.append(now)
            return True

    def retry_after_seconds(self) -> int:
        """Rough hint of when the oldest tracked event exits the window."""
        with self._lock:
            if not self.enabled or not self._events:
                return 0
            remaining = self.window_seconds - (time.monotonic() - self._events[0])
            return max(0, ceil(remaining))


research_limiter = RateLimiter(
    RATE_LIMIT_RESEARCH_MAX, RATE_LIMIT_RESEARCH_WINDOW_SECONDS
)
