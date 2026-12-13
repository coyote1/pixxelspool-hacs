"""Fetches PixxelSpool's state for all entities at once."""
from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import PixxelSpoolApi, PixxelSpoolAuthError, PixxelSpoolError
from .const import DOMAIN, SCAN_INTERVAL

_LOGGER = logging.getLogger(__name__)


class PixxelSpoolCoordinator(DataUpdateCoordinator[dict]):
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, api: PixxelSpoolApi) -> None:
        super().__init__(hass, _LOGGER, config_entry=entry, name=DOMAIN, update_interval=SCAN_INTERVAL)
        self.api = api
        self.hub_id: str | None = None      # the PixxelSpool device in the device registry

    async def _async_update_data(self) -> dict:
        try:
            printers = await self.api.printers()
            queue = await self.api.queue()
        except PixxelSpoolAuthError as err:
            raise ConfigEntryAuthFailed(str(err)) from err
        except PixxelSpoolError as err:
            raise UpdateFailed(str(err)) from err
        return {"printers": {p["id"]: p for p in printers if p.get("id")},
                "queue": queue,
                "queue_printers": {p["id"]: p for p in queue.get("printers") or [] if p.get("id")}}
