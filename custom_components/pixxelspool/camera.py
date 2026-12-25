"""The camera of each printer, as PixxelSpool shows it. PixxelSpool connects to it only while somebody looks."""
from __future__ import annotations

import asyncio
import logging

import aiohttp
from aiohttp import web

from homeassistant.components.camera import Camera
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import PixxelSpoolConfigEntry
from .api import PixxelSpoolError
from .entity import PrinterEntity, each_printer, sync_platform

_LOGGER = logging.getLogger(__name__)
AGAIN = 3      # seconds until a stream that broke off is opened again


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data
    entry.async_on_unload(sync_platform(coordinator, add, lambda data: each_printer(data, lambda pid, p: [PrinterCamera(coordinator, pid)])))


class PrinterCamera(PrinterEntity, Camera):
    def __init__(self, coordinator, pid):
        PrinterEntity.__init__(self, coordinator, pid, "camera")
        Camera.__init__(self)
        self._gone = False
        self._attr_brand, self._attr_model = "Bambu Lab", (self.printer or {}).get("model") or None

    def wanted(self, data: dict) -> bool:
        """Only while the camera is switched on in PixxelSpool (1.4.2 and later say so)."""
        return super().wanted(data) and bool((data.get("printers", {}).get(self.printer_id) or {}).get("camera"))

    @property
    def available(self) -> bool:
        return super().available and bool((self.printer or {}).get("connected"))

    async def async_will_remove_from_hass(self) -> None:
        self._gone = True       # switched off in PixxelSpool, or the entry is unloaded: open streams end
        await super().async_will_remove_from_hass()

    async def async_camera_image(self, width: int | None = None, height: int | None = None) -> bytes | None:
        try:
            return await self.coordinator.api.picture("/api/camera/snapshot", self.printer_id)
        except PixxelSpoolError as err:
            _LOGGER.debug("camera picture: %s", err)
            return None

    async def handle_async_mjpeg_stream(self, request: web.Request) -> web.StreamResponse | None:
        """The moving picture, passed on as it comes. PixxelSpool ends its stream after 10 minutes: it is opened again
        as long as somebody looks and the entity is there."""
        out = web.StreamResponse(headers={"Content-Type": "multipart/x-mixed-replace; boundary=frame", "Cache-Control": "no-store"})
        await out.prepare(request)
        while self.available and not self._gone:
            try:
                async for part in self.coordinator.api.stream("/api/camera/stream", self.printer_id):
                    await out.write(part)
                    if self._gone:
                        return out
            except (ConnectionResetError, aiohttp.ClientConnectionResetError):
                break       # nobody looks any more
            except PixxelSpoolError as err:
                _LOGGER.debug("camera stream: %s", err)
            await asyncio.sleep(AGAIN)
        return out
