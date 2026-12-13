"""Fetches PixxelSpool's state for all entities at once, listens to its live channel and notices events."""
from __future__ import annotations

import asyncio
import logging
from typing import Callable

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import PixxelSpoolApi, PixxelSpoolAuthError, PixxelSpoolError
from .const import ACTIVE, DOMAIN, SCAN_INTERVAL

_LOGGER = logging.getLogger(__name__)
QUIET = {"reader", "readerror", "testscan", "toast", "wreaders", "halinks"}     # live messages that change nothing shown here


class PixxelSpoolCoordinator(DataUpdateCoordinator[dict]):
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, api: PixxelSpoolApi) -> None:
        super().__init__(hass, _LOGGER, config_entry=entry, name=DOMAIN, update_interval=SCAN_INTERVAL)
        self.api = api
        self.hub_id: str | None = None      # the PixxelSpool device in the device registry
        self._event_listeners: list[Callable[[str, dict], None]] = []
        self.wanted: dict[str, str] = {}      # unique id → English entity id (entity.want_id)

    async def _async_update_data(self) -> dict:
        try:
            st = await self.api.state()
        except PixxelSpoolAuthError as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except PixxelSpoolError as err:
            if "404" in str(err) or "Not Found" in str(err):
                raise UpdateFailed("PixxelSpool is too old for this integration: please update PixxelSpool") from err
            raise UpdateFailed(str(err)) from err
        data = {**st, "printers": {p["id"]: p for p in st.get("printers") or [] if p.get("id")}}
        if self.data:
            self._notice(self.data, data)
        return data

    # ------------------------------------------------------------ events for automations (event.pixxelspool)
    @callback
    def add_event_listener(self, fn: Callable[[str, dict], None]) -> Callable[[], None]:
        self._event_listeners.append(fn)
        return lambda: self._event_listeners.remove(fn)

    def _fire(self, kind: str, data: dict) -> None:
        if f"event_{kind}" in ((self.data or {}).get("off") or []):     # switched off in PixxelSpool
            return
        for fn in list(self._event_listeners):
            fn(kind, data)

    def _notice(self, old: dict, new: dict) -> None:
        """Compare the last state with the new one: what happened in between becomes an event."""
        for pid, p in new["printers"].items():
            o = old.get("printers", {}).get(pid)
            if not o:
                continue
            base = {"printer_id": pid, "printer": p.get("name")}
            nxt = (p.get("next") or {}).get("name")
            if p.get("state") != o.get("state") and o.get("state") in ACTIVE:
                if p.get("state") == "finish":
                    self._fire("print_finished", {**base, "job": o.get("job"), "next": nxt})
                elif p.get("state") == "failed":
                    self._fire("print_failed", {**base, "job": o.get("job")})
            if p.get("ready") and not o.get("ready") and new.get("advanced"):      # the queue starts prints only then
                self._fire("queue_ready", {**base, "next": nxt})
            if p.get("short") and not o.get("short"):
                self._fire("not_enough_filament", {**base, "job": p.get("job"),
                                                   "missing": [f"{x.get('spool') or x.get('slot')}: {x.get('need_g')} g / {x.get('have_g')} g" for x in p["short"]]})
        gone = {x.get("id") for x in old.get("emptied") or []}
        for x in new.get("emptied") or []:
            if x.get("id") not in gone:
                self._fire("spool_empty", {"spool": x.get("name"), "color": x.get("hex"), "spool_id": x.get("id")})
        had = {(x.get("name"), x.get("why")) for x in old.get("shopping") or []}
        for x in new.get("shopping") or []:
            if x.get("why") in ("low", "below_min") and (x.get("name"), x.get("why")) not in had:     # not what was put on the list by hand
                self._fire("spool_low" if x.get("why") == "low" else "below_min", {"color": x.get("name"), "hex": x.get("hex")})

    # ------------------------------------------------------------ live channel
    async def listen(self) -> None:
        """Refresh as soon as PixxelSpool reports a change (the 30 s poll stays as a fallback)."""
        while True:
            try:
                async for msg in self.api.events():
                    if msg.get("type") not in QUIET:
                        await self.async_request_refresh()
            except asyncio.CancelledError:
                raise
            except PixxelSpoolAuthError:
                _LOGGER.debug("live channel: login needed")
            except Exception as err:        # noqa: BLE001 – reconnect whatever broke the connection
                _LOGGER.debug("live channel closed: %s", err)
            await asyncio.sleep(30)
