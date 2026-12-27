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
from .const import ACTIVE, DOMAIN, REST, SCAN_INTERVAL

_LOGGER = logging.getLogger(__name__)
QUIET = {"reader", "readerror", "testscan", "toast", "wreaders", "halinks"}     # live messages that change nothing shown here
SENT_BEFORE = 10      # PixxelSpool before 1.5 sends only the last spools used up, this many
AUTH_RETRY = 600      # seconds: the live channel after its key was not accepted (the regular poll starts the re-pairing)


class PixxelSpoolCoordinator(DataUpdateCoordinator[dict]):
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, api: PixxelSpoolApi) -> None:
        super().__init__(hass, _LOGGER, config_entry=entry, name=DOMAIN, update_interval=SCAN_INTERVAL)
        self.api = api
        self.hub_id: str | None = None      # the PixxelSpool device in the device registry
        self.app = False      # PixxelSpool runs as Home Assistant's app (api.is_app)
        self._event_listeners: list[Callable[[str, dict], None]] = []
        self._news: list[tuple[str, dict]] = []      # noticed in the state just fetched, told once all entities show it
        self.wanted: dict[str, str] = {}      # unique id → English entity id (entity.want_id)
        # printer id → event → what it was last fired for, so a printer reconnecting or PixxelSpool restarting does not
        # fire the same waiting print or the same short print again
        self._fired: dict[str, dict[str, str]] = {}
        # printer id → the print it was last seen at: its end also counts when the printer was offline in between
        self._running: dict[str, str | None] = {}
        self._rested: set[str] = set()      # printers seen without a print since the last one: the next print is a new one
        self._paused: dict[str, bool] = {}      # printer id → was its print paused when last seen

    async def _async_update_data(self) -> dict:
        try:
            st = await self.api.state()
        except PixxelSpoolAuthError as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except PixxelSpoolError as err:
            if err.status == 404:
                raise UpdateFailed("PixxelSpool is too old for this integration: please update PixxelSpool") from err
            raise UpdateFailed(str(err)) from err
        data = {**st, "printers": {p["id"]: p for p in st.get("printers") or [] if p.get("id")}}
        self._news = []
        if self.data:
            self._notice(self.data, data)
        return data

    @callback
    def async_update_listeners(self) -> None:
        """Events come after the entities: after a gap the event entity is available again by then (automations do not see
        what is told before), and the camera and the status an automation asks for are the new ones."""
        super().async_update_listeners()
        if self.last_update_success:
            news, self._news = self._news, []
            for kind, data in news:
                for fn in list(self._event_listeners):
                    fn(kind, data)

    # ------------------------------------------------------------ events for automations (event.pixxelspool)
    @callback
    def add_event_listener(self, fn: Callable[[str, dict], None]) -> Callable[[], None]:
        self._event_listeners.append(fn)
        return lambda: self._event_listeners.remove(fn)

    def _fire(self, kind: str, data: dict) -> None:
        self._news.append((kind, data))

    def _notice(self, old: dict, new: dict) -> None:
        """Compare the last state with the new one: what happened in between becomes an event."""
        for pid, p in new["printers"].items():
            o = old.get("printers", {}).get(pid)
            if not o:
                continue
            base = {"printer_id": pid, "printer": p.get("name")}
            nxt = (p.get("next") or {}).get("name")
            fired = self._fired.setdefault(pid, {})
            if p.get("state") in ACTIVE:
                fired.pop("queue_ready", None)          # printed in between: the same entry may wait again
            if p.get("state") in ("finish", "failed"):
                fired.pop("not_enough_filament", None)  # the print is over: a new one of the same name counts again
            if o.get("state") in ACTIVE:
                self._running[pid] = o.get("job")
            self._begin(pid, o, p, base)
            if p.get("state") in ("finish", "failed") and pid in self._running:
                job = self._running.pop(pid)
                # after a gap only the same print: another one may have run meanwhile
                if o.get("state") in ACTIVE or (job and job == p.get("job")):
                    if p.get("state") == "finish":
                        self._fire("print_finished", {**base, "job": job, "next": nxt})
                    else:
                        self._fire("print_failed", {**base, "job": job})
            entry = str((p.get("next") or {}).get("id") or nxt or "")
            if p.get("ready") and not o.get("ready") and new.get("advanced") and fired.get("queue_ready") != entry:   # the queue starts prints only then
                fired["queue_ready"] = entry
                self._fire("queue_ready", {**base, "next": nxt})
            job = str(p.get("job") or "")
            if p.get("short") and not o.get("short") and fired.get("not_enough_filament") != job:
                fired["not_enough_filament"] = job
                self._fire("not_enough_filament", {**base, "job": p.get("job"),
                                                   "missing": [f"{x.get('spool') or x.get('slot')}: {x.get('need_g')} g / {x.get('have_g')} g" for x in p["short"]]})
        gone = [x.get("id") for x in old.get("emptied") or []]
        empty = (new.get("emptied") or []) if "emptied" in old else []      # the last one used up comes first
        if len(gone) == SENT_BEFORE and (known := [i for i, x in enumerate(empty) if x.get("id") in gone]):
            empty = empty[:known[-1]]       # what follows was used up before those: cut off until now, no news
        for x in empty:
            if x.get("id") not in gone:
                self._fire("spool_empty", {"spool": x.get("name"), "color": x.get("hex"), "spool_id": x.get("id")})
        # by the color's number, if PixxelSpool sends it: its name changes with PixxelSpool's language
        had = {(x.get(k), x.get("why")) for x in old.get("shopping") or [] for k in ("product", "name") if x.get(k)}
        for x in new.get("shopping") or []:
            if x.get("why") in ("low", "below_min") and not had & {(x.get("product"), x["why"]), (x.get("name"), x["why"])}:     # not what was put on the list by hand
                self._fire("spool_low" if x.get("why") == "low" else "below_min", {"color": x.get("name"), "hex": x.get("hex")})
        self._news = [x for x in self._news if f"event_{x[0]}" not in (new.get("off") or [])]      # switched off in PixxelSpool

    def _begin(self, pid: str, o: dict, p: dict, base: dict) -> None:
        """A print started, was paused or goes on. Seen against what the printer did when it was last there: coming back
        online, or a restart of PixxelSpool, starts nothing. A calibration is no print."""
        was, now, job = o.get("state"), p.get("state"), p.get("job")
        if was in REST:
            self._rested.add(pid)
            self._paused.pop(pid, None)
        elif was in ACTIVE:
            self._paused[pid] = was == "pause"
        if now not in ("prepare", "running", "pause"):
            return
        # while it prepares, the printer can still tell the name of the print before: then wait until it prints
        if pid in self._rested and (now != "prepare" or (job and job != o.get("job"))):
            self._rested.discard(pid)
            self._paused[pid] = False
            if not p.get("calibration"):
                self._fire("print_started", {**base, "job": job, "minutes": p.get("remaining_min") or None})
        paused = self._paused.get(pid)
        if paused is None or p.get("calibration"):
            return
        if now == "pause" and not paused:
            why = next((m.get("text") for m in p.get("messages") or [] if m.get("text")), None)
            self._fire("print_paused", {**base, "job": job, "reason": why})
        elif now == "running" and paused and self._running.get(pid) == job:
            self._fire("print_resumed", {**base, "job": job})
        self._paused[pid] = now == "pause"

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
                _LOGGER.debug("live channel: key or login not accepted, trying again in %s s", AUTH_RETRY)
                await asyncio.sleep(AUTH_RETRY)
                continue
            except Exception as err:        # noqa: BLE001 – reconnect whatever broke the connection
                _LOGGER.debug("live channel closed: %s", err)
            await asyncio.sleep(30)
