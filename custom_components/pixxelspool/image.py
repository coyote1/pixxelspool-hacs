"""The picture of the print (its build plate as sliced) of each printer: the one that runs, or the last one."""
from __future__ import annotations

from datetime import datetime
import re

from homeassistant.components.image import ImageEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import dt as dt_util

from . import PixxelSpoolConfigEntry
from .api import PixxelSpoolError
from .entity import PrinterEntity, each_printer, sync_platform


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data
    entry.async_on_unload(sync_platform(coordinator, add, lambda data: each_printer(data, lambda pid, p: [PrintPicture(coordinator, hass, pid)])))


class PrintPicture(PrinterEntity, ImageEntity):
    _attr_content_type = "image/png"

    def __init__(self, coordinator, hass, pid):
        PrinterEntity.__init__(self, coordinator, pid, "print_picture")
        ImageEntity.__init__(self, hass)
        self._shown: str | None = None      # which picture image_last_updated and _png belong to
        self._png: bytes | None = None
        self._look()

    def wanted(self, data: dict) -> bool:
        """PixxelSpool before 1.5 has no picture to give."""
        return super().wanted(data) and "picture" in (data.get("printers", {}).get(self.printer_id) or {})

    @property
    def available(self) -> bool:
        return super().available and bool((self.printer or {}).get("picture"))

    def _look(self) -> None:
        now = (self.printer or {}).get("picture")
        if now and now != self._shown:
            self._shown, self._png = now, None
            # the time in PixxelSpool's id of the picture ("name-1766700000"): the same after a restart, so only another picture is new
            at = re.search(r"-(\d{9,11})$", str(now))
            self._attr_image_last_updated: datetime | None = dt_util.utc_from_timestamp(int(at[1])) if at else dt_util.utcnow()

    @callback
    def _handle_coordinator_update(self) -> None:
        self._look()
        super()._handle_coordinator_update()

    async def async_image(self) -> bytes | None:
        if self._png is None and self.available:
            of = self._shown
            try:
                png = await self.coordinator.api.picture("/api/ha/picture", self.printer_id)
            except PixxelSpoolError:
                return None
            if of != self._shown:       # another print began meanwhile
                return png
            self._png = png
        return self._png
