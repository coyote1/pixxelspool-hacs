"""A small client for the PixxelSpool web API (the same one its own page uses)."""
from __future__ import annotations

import asyncio
from typing import Any

import aiohttp


class PixxelSpoolError(Exception):
    """PixxelSpool cannot be reached or answered with an error."""


class PixxelSpoolAuthError(PixxelSpoolError):
    """PixxelSpool has an app password and the one given is missing or wrong."""


class PixxelSpoolApi:
    def __init__(self, session: aiohttp.ClientSession, url: str, password: str = "") -> None:
        self._session = session
        self._url = url.rstrip("/")
        self._password = password or ""
        self._login_lock = asyncio.Lock()

    async def _request(self, method: str, path: str, body: dict | None = None, retry: bool = True) -> Any:
        try:
            async with self._session.request(method, self._url + path, json=body,
                                             timeout=aiohttp.ClientTimeout(total=20)) as resp:
                data = await resp.json(content_type=None)
                if resp.status == 401 and isinstance(data, dict) and data.get("login"):
                    if not retry:
                        raise PixxelSpoolAuthError("login needed")
                    await self.login()
                    return await self._request(method, path, body, retry=False)
                if resp.status >= 400:
                    raise PixxelSpoolError((data or {}).get("error") if isinstance(data, dict) else f"HTTP {resp.status}")
                return data
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as err:
            raise PixxelSpoolError(str(err) or type(err).__name__) from err

    async def login(self) -> None:
        """Sign in with the app password (only needed when one is set); the session cookie is kept."""
        async with self._login_lock:
            if not self._password:
                raise PixxelSpoolAuthError("password needed")
            try:
                async with self._session.post(self._url + "/api/auth/login", json={"password": self._password, "remember": True},
                                              timeout=aiohttp.ClientTimeout(total=20)) as resp:
                    data = await resp.json(content_type=None)
                    if resp.status >= 400:
                        raise PixxelSpoolAuthError((data or {}).get("error") or "login failed")
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as err:
                raise PixxelSpoolError(str(err) or type(err).__name__) from err

    async def info(self) -> dict:
        """Whether PixxelSpool answers and if it has an app password: {"enabled": bool, ...}."""
        return await self._request("GET", "/api/auth")

    async def printers(self) -> list:
        return (await self._request("GET", "/api/printer")).get("printers") or []

    async def queue(self) -> dict:
        return await self._request("GET", "/api/queue")

    async def start_next(self, printer: str) -> dict:
        """Start the next print of the queue on this printer: the build plate is empty."""
        return await self._request("POST", "/api/queue/next", {"printer": printer})
