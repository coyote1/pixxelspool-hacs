"""A small client for the PixxelSpool web API (the same one its own page uses)."""
from __future__ import annotations

import asyncio
import json
from typing import Any

import aiohttp


class PixxelSpoolError(Exception):
    """PixxelSpool cannot be reached or answered with an error."""


class PixxelSpoolAuthError(PixxelSpoolError):
    """PixxelSpool wants a pairing (or the app password of an older setup), or the key was removed there."""


class PixxelSpoolTooOld(PixxelSpoolError):
    """PixxelSpool answers, but has no pairing yet (older than 1.3)."""


class PixxelSpoolApi:
    def __init__(self, session: aiohttp.ClientSession, url: str, password: str = "", key: str = "") -> None:
        self._session = session
        self._url = url.rstrip("/")
        self._password = password or ""
        self._key = key or ""
        self._login_lock = asyncio.Lock()

    def _headers(self) -> dict:
        return {"Authorization": f"Bearer {self._key}"} if self._key else {}

    async def _request(self, method: str, path: str, body: dict | None = None, retry: bool = True) -> Any:
        try:
            async with self._session.request(method, self._url + path, json=body, headers=self._headers(),
                                             timeout=aiohttp.ClientTimeout(total=20)) as resp:
                data = await resp.json(content_type=None)
                if resp.status == 401 and isinstance(data, dict) and (data.get("pair") or self._key):
                    raise PixxelSpoolAuthError(data.get("error") or "pairing needed")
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

    async def pair(self, code: str, name: str) -> str:
        """Exchange the pairing code from PixxelSpool's options for a key; from then on every request carries it."""
        try:
            async with self._session.post(self._url + "/api/ha/pair", json={"code": code, "name": name},
                                          timeout=aiohttp.ClientTimeout(total=20)) as resp:
                data = await resp.json(content_type=None)
                if resp.status in (404, 405):
                    raise PixxelSpoolTooOld("no pairing")
                if resp.status >= 400 or not isinstance(data, dict) or not data.get("key"):
                    raise PixxelSpoolAuthError((data or {}).get("error") if isinstance(data, dict) else f"HTTP {resp.status}")
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as err:
            raise PixxelSpoolError(str(err) or type(err).__name__) from err
        self._key = data["key"]
        return self._key

    async def info(self) -> dict:
        """Whether PixxelSpool answers and if it has an app password: {"enabled": bool, ...}."""
        return await self._request("GET", "/api/auth")

    async def state(self) -> dict:
        """Everything the entities show, in one answer (PixxelSpool 1.3 and later)."""
        return await self._request("GET", "/api/ha/state")

    async def events(self):
        """PixxelSpool's live channel: yields each message ({"type": …}) as it comes. Ends when the connection does."""
        async with self._session.get(self._url + "/api/events", headers=self._headers(),
                                     timeout=aiohttp.ClientTimeout(total=None, sock_connect=20, sock_read=60)) as resp:
            if resp.status == 401 and self._key:
                raise PixxelSpoolAuthError("key not accepted")
            if resp.status == 401:
                await self.login()
                raise PixxelSpoolError("signed in again")
            if resp.status >= 400:
                raise PixxelSpoolError(f"HTTP {resp.status}")
            async for raw in resp.content:
                line = raw.decode("utf-8", "replace").strip()
                if line.startswith("data:"):
                    try:
                        msg = json.loads(line[5:])
                    except ValueError:
                        continue
                    if isinstance(msg, dict):
                        yield msg

    async def control(self, printer: str, action: str, **extra) -> dict:
        """Pause, resume, stop or the print speed (level 1–4): needs advanced control in PixxelSpool."""
        return await self._request("POST", "/api/printer/ctl", {"printer": printer, "action": action, **extra})

    async def move_bed(self, printer: str, step: int) -> dict:
        """Move the bed (minus is up, as in Bambu Studio): needs advanced control."""
        return await self._request("POST", "/api/printer/move", {"printer": printer, "axis": "Z", "step": step})

    async def home(self, printer: str) -> dict:
        return await self._request("POST", "/api/printer/home", {"printer": printer})

    async def light(self, printer: str, on: bool) -> dict:
        return await self._request("POST", "/api/printer/light", {"printer": printer, "on": on})

    async def start_next(self, printer: str) -> dict:
        """Start the next print of the queue on this printer: the build plate is empty."""
        return await self._request("POST", "/api/queue/next", {"printer": printer})
