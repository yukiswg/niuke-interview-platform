"""
Gemini Flash client with automatic model fallback.
"""
from __future__ import annotations

import json
import os
import time
import requests

_last_call: float = 0.0

MODEL_FALLBACK = [
    "gemini-2.0-flash-lite",
    "gemini-2.0-flash",
    "gemini-2.5-flash",
    "gemini-flash-lite-latest",
]


def generate(
    prompt: str,
    model: str = "",
    rate_limit: float = 7.0,
    temperature: float = 0.3,
    max_tokens: int = 2048,
) -> dict:
    """
    Call Gemini with auto-fallback on 429/404.
    Returns parsed JSON dict or {} on failure.
    """
    global _last_call

    api_key = os.environ.get("GEMINI_API_KEY", "")
    if not api_key:
        return {}

    elapsed = time.time() - _last_call
    if elapsed < rate_limit:
        time.sleep(rate_limit - elapsed)

    models = (
        [model] + [m for m in MODEL_FALLBACK if m != model]
        if model
        else MODEL_FALLBACK
    )
    _last_call = time.time()

    for m in models:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{m}"
            f":generateContent?key={api_key}"
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": temperature,
                "maxOutputTokens": max_tokens,
            },
        }
        try:
            resp = requests.post(url, json=payload, timeout=30)
            if resp.status_code == 200:
                return _parse_response(resp)
            if resp.status_code in (429, 404):
                time.sleep(1)
                continue
            return {}
        except requests.RequestException:
            return {}

    return {}


def _parse_response(resp: requests.Response) -> dict:
    try:
        candidates = resp.json().get("candidates", [{}])
        parts = candidates[0].get("content", {}).get("parts", [{}])
        text = parts[0].get("text", "").strip()
        # Strip markdown fences
        if text.startswith("```"):
            text = text.split("\n", 1)[-1].rsplit("```", 1)[0]
        return json.loads(text)
    except (json.JSONDecodeError, KeyError, IndexError):
        return {}
