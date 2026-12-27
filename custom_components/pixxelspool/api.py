"""A small client for the PixxelSpool web API (the same one its own page uses)."""
from __future__ import annotations

import asyncio
import json
from typing import Any

import aiohttp
from yarl import URL


class PixxelSpoolError(Exception):
    """PixxelSpool cannot be reached or answered with an error (status: its HTTP status, if it answered)."""

    def __init__(self, message: str, status: int | None = None) -> None:
        super().__init__(message)
        self.status = status


class PixxelSpoolAuthError(PixxelSpoolError):
    """PixxelSpool wants a pairing (or the app password of an older setup), or the key was removed there."""


class PixxelSpoolTooOld(PixxelSpoolError):
    """PixxelSpool answers, but has no pairing yet (older than 1.3)."""


class PixxelSpoolInvalidCode(PixxelSpoolError):
    """The pairing code is wrong, or no code is active (expired, or a new one was made)."""


class PixxelSpoolTooManyLinks(PixxelSpoolError):
    """PixxelSpool has as many paired Home Assistant installations as it takes: unpair an old one there first."""


TIMEOUT = 20
CONNECT_TIMEOUT = 8
NOT_THERE = (aiohttp.ClientConnectorError, aiohttp.ConnectionTimeoutError)      # no connection at all: nothing was sent yet
START_TIMEOUT = 150     # starting a print sends the file to the printer before PixxelSpool answers


def _message(data: Any, status: int) -> str:
    """The error text of an answer: PixxelSpool's own ("error"), FastAPI's ("detail"), else the status."""
    if isinstance(data, dict):
        for k in ("error", "detail"):
            if data.get(k):
                return str(data[k])
    return f"HTTP {status}"


async def _json(resp: aiohttp.ClientResponse) -> Any:
    """The answer as JSON, or None when it is none (e.g. an HTML error page of a proxy)."""
    try:
        return await resp.json(content_type=None)
    except ValueError:
        return None


def same_machine(url: str) -> str:
    """homeassistant.local at 127.0.0.1, for a Home Assistant that has PixxelSpool as its app ("" for other addresses).
    While another app restarts, that name can lead to an address PixxelSpool does not answer at."""
    try:
        u = URL(url)
        return str(u.with_host("127.0.0.1")).rstrip("/") if u.scheme == "http" and u.host == "homeassistant.local" else ""
    except ValueError:
        return ""


class PixxelSpoolApi:
    def __init__(self, session: aiohttp.ClientSession, url: str, password: str = "", key: str = "", other: str = "") -> None:
        """other: a second address of the same PixxelSpool, taken when the first cannot be reached (and the other way round)."""
        self._session = session
        self._url = url.rstrip("/")
        self._other = other
        self._password = password or ""
        self._key = key or ""
        self._login_lock = asyncio.Lock()

    def _headers(self) -> dict:
        return {"Authorization": f"Bearer {self._key}"} if self._key else {}

    async def _request(self, method: str, path: str, body: dict | None = None, retry: bool = True, timeout: int = TIMEOUT,
                       swap: bool = True) -> Any:
        url = self._url
        try:
            async with self._session.request(method, url + path, json=body, headers=self._headers(),
                                             timeout=aiohttp.ClientTimeout(total=timeout, sock_connect=CONNECT_TIMEOUT)) as resp:
                data = await _json(resp)
                if resp.status == 401 and isinstance(data, dict) and (data.get("pair") or self._key):
                    raise PixxelSpoolAuthError(data.get("error") or "pairing needed", resp.status)
                if resp.status == 401 and isinstance(data, dict) and data.get("login"):
                    if not retry:
                        raise PixxelSpoolAuthError("login needed", resp.status)
                    await self.login()
                    return await self._request(method, path, body, retry=False, timeout=timeout, swap=swap)
                if resp.status >= 400:
                    raise PixxelSpoolError(_message(data, resp.status), resp.status)
                if data is None:
                    raise PixxelSpoolError("no JSON in the answer", resp.status)
                return data
        except NOT_THERE as err:
            if not self._other or not swap:
                raise PixxelSpoolError(str(err) or type(err).__name__) from err
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as err:
            raise PixxelSpoolError(str(err) or type(err).__name__) from err
        if self._url == url:        # not when another request has changed it meanwhile
            self._url, self._other = self._other, self._url
        return await self._request(method, path, body, retry=retry, timeout=timeout, swap=False)

    async def login(self) -> None:
        """Sign in with the app password (only needed when one is set); the session cookie is kept."""
        async with self._login_lock:
            if not self._password:
                raise PixxelSpoolAuthError("password needed")
            try:
                async with self._session.post(self._url + "/api/auth/login", json={"password": self._password, "remember": True},
                                              timeout=aiohttp.ClientTimeout(total=TIMEOUT)) as resp:
                    data = await _json(resp)
                    if resp.status >= 400:
                        raise PixxelSpoolAuthError(_message(data, resp.status) if data else "login failed", resp.status)
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as err:
                raise PixxelSpoolError(str(err) or type(err).__name__) from err

    async def pair(self, code: str, name: str) -> str:
        """Exchange the pairing code from PixxelSpool's options for a key; from then on every request carries it."""
        try:
            async with self._session.post(self._url + "/api/ha/pair", json={"code": code, "name": name},
                                          timeout=aiohttp.ClientTimeout(total=TIMEOUT)) as resp:
                data = await _json(resp)
                text = _message(data, resp.status)
                # before pairing existed: no such path, or (with an app password) the login wall in front of it
                if resp.status in (404, 405) or (resp.status == 401 and isinstance(data, dict) and data.get("login")):
                    raise PixxelSpoolTooOld("no pairing", resp.status)
                # halink.PairError answers 403: a wrong or expired code, or too many paired installations
                if resp.status == 403 and "Too many" in text:
                    raise PixxelSpoolTooManyLinks(text, resp.status)
                if resp.status == 403 and "pairing code" in text:
                    raise PixxelSpoolInvalidCode(text, resp.status)
                if resp.status >= 400:
                    raise PixxelSpoolError(text, resp.status)
                if not isinstance(data, dict) or not data.get("key"):
                    raise PixxelSpoolError("no key in the answer", resp.status)
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as err:
            raise PixxelSpoolError(str(err) or type(err).__name__) from err
        self._key = data["key"]
        return self._key

    async def state(self) -> dict:
        """Everything the entities show, in one answer (PixxelSpool 1.3 and later)."""
        return await self._request("GET", "/api/ha/state")

    async def is_app(self) -> bool:
        """Whether this PixxelSpool is Home Assistant's app: it then has a page in the sidebar. Not known: no."""
        try:
            data = await self._request("GET", "/api/auth")
        except PixxelSpoolError:
            return False
        return isinstance(data, dict) and data.get("host") == "haapp"

    async def picture(self, path: str, printer: str) -> bytes:
        """A picture (camera, print) of a printer."""
        parts = [part async for part in self.stream(path, printer, total=TIMEOUT)]
        if not parts:
            raise PixxelSpoolError("empty picture")
        return b"".join(parts)

    async def stream(self, path: str, printer: str, total: int | None = None):
        """The bytes of a picture or of a moving one, piece by piece. While PixxelSpool is reached at its other address
        only, _request (the state every 30 s) has already changed to that one."""
        try:
            async with self._session.get(self._url + path, params={"printer": printer}, headers=self._headers(),
                                         timeout=aiohttp.ClientTimeout(total=total, sock_connect=CONNECT_TIMEOUT, sock_read=30)) as resp:
                if resp.status != 200:
                    raise PixxelSpoolError(_message(await _json(resp), resp.status), resp.status)
                async for part in resp.content.iter_any():
                    yield part
        except (aiohttp.ClientError, asyncio.TimeoutError) as err:
            raise PixxelSpoolError(str(err) or type(err).__name__) from err

    async def events(self):
        """PixxelSpool's live channel: yields each message ({"type": …}) as it comes. Ends when the connection does."""
        async with self._session.get(self._url + "/api/events", headers=self._headers(),
                                     timeout=aiohttp.ClientTimeout(total=None, sock_connect=20, sock_read=60)) as resp:
            if resp.status == 401 and self._key:
                raise PixxelSpoolAuthError("key not accepted", resp.status)
            if resp.status == 401:
                await self.login()
                raise PixxelSpoolError("signed in again")
            if resp.status >= 400:
                raise PixxelSpoolError(f"HTTP {resp.status}", resp.status)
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
        return await self._request("POST", "/api/queue/next", {"printer": printer}, timeout=START_TIMEOUT)
