"""
HTTP client with rate limiting, retry logic, and session management.
"""
from __future__ import annotations

import time
import logging
import random
from typing import Optional

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from scraper.filters import _load_config

logger = logging.getLogger(__name__)

# Global rate-limit state
_last_request_time: float = 0.0
_locked: bool = False


def _rate_limit(delay: float) -> None:
    """Enforce minimum delay between requests."""
    global _last_request_time
    elapsed = time.monotonic() - _last_request_time
    if elapsed < delay:
        time.sleep(delay - elapsed)
    _last_request_time = time.monotonic()


def _build_session(
    user_agent: str,
    max_retries: int = 3,
) -> requests.Session:
    """Build a requests session with retry strategy."""
    cfg = _load_config()
    rate_limit = float(cfg.get("scraper", {}).get("rate_limit_seconds", 2.0))
    timeout = int(cfg.get("scraper", {}).get("request_timeout", 30))

    session = requests.Session()

    retry_strategy = Retry(
        total=max_retries,
        backoff_factor=1.5,
        status_forcelist={429, 500, 502, 503, 504},
        allowed_methods=["HEAD", "GET", "POST", "OPTIONS"],
    )

    adapter = HTTPAdapter(max_retries=retry_strategy)
    session.mount("https://", adapter)
    session.mount("http://", adapter)

    session.headers.update({
        "User-Agent": user_agent,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Accept-Encoding": "gzip, deflate",
        "DNT": "1",
        "Connection": "keep-alive",
        "Upgrade-Insecure-Requests": "1",
    })

    return session, rate_limit, timeout


class NiukeClient:
    """
    HTTP client for Niuke.com with built-in rate limiting,
    retry logic, and error handling.
    """

    def __init__(
        self,
        username: Optional[str] = None,
        password: Optional[str] = None,
        token: Optional[str] = None,
    ):
        cfg = _load_config()
        sc = cfg.get("scraper", {})
        self.user_agent = sc.get("user_agent", "niuke-scraper/1.0 (+https://example.com)")
        self.max_retries = int(sc.get("max_retries", 3))
        self.session: Optional[requests.Session] = None
        self.rate_limit = float(sc.get("rate_limit_seconds", 2.0))
        self.timeout = int(sc.get("request_timeout", 30))
        self.username = username
        self.password = password
        self.token = token

    def _ensure_session(self) -> requests.Session:
        if self.session is None:
            self.session, _, _ = _build_session(self.user_agent, self.max_retries)
            # Auto-login if credentials are available
            if self.username and self.password and not self._logged_in:
                self._login()
        return self.session

    _logged_in: bool = False

    def _login(self) -> bool:
        """Login to nowcoder.com using phone + password."""
        login_url = "https://www.nowcoder.com/ncjson/login/phone"
        payload = {
            "phone": self.username,
            "password": self.password,
            "type": 0,
        }
        try:
            _rate_limit(self.rate_limit)
            resp = self.session.post(
                login_url,
                json=payload,
                headers={
                    "Content-Type": "application/json",
                    "Referer": "https://www.nowcoder.com/login",
                    "Origin": "https://www.nowcoder.com",
                },
                timeout=self.timeout,
            )
            data = resp.json() if resp.headers.get("Content-Type", "").startswith("application/json") else {}
            if data.get("code") == 0 or resp.status_code == 200:
                self._logged_in = True
                logger.info("[Auth] Login successful")
                return True
            else:
                logger.warning(f"[Auth] Login failed: {data.get('msg', resp.status_code)}")
                return False
        except Exception as e:
            logger.warning(f"[Auth] Login error: {e}")
            return False

    def _get(self, url: str, **kwargs) -> requests.Response:
        """Make a GET request with rate limiting and jitter."""
        _rate_limit(self.rate_limit)
        # Add random jitter ±20% to avoid thundering herd
        jitter = self.rate_limit * 0.2 * (random.random() * 2 - 1)
        time.sleep(max(0, jitter))

        s = self._ensure_session()
        defaults = {"timeout": self.timeout, "allow_redirects": True}
        defaults.update(kwargs)

        logger.debug(f"GET {url}")
        resp = s.get(url, **defaults)
        resp.raise_for_status()
        return resp

    def _post(self, url: str, **kwargs) -> requests.Response:
        """Make a POST request with rate limiting."""
        _rate_limit(self.rate_limit)
        s = self._ensure_session()
        defaults = {"timeout": self.timeout}
        defaults.update(kwargs)
        logger.debug(f"POST {url}")
        resp = s.post(url, **defaults)
        resp.raise_for_status()
        return resp

    def get_html(self, url: str, **kwargs) -> str:
        """Fetch a URL and return raw HTML text."""
        resp = self._get(url, **kwargs)
        return resp.text

    def close(self) -> None:
        """Close the underlying session."""
        if self.session:
            self.session.close()
            self.session = None

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()
