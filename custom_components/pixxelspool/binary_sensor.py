"""Binary sensors of each printer: ready for the next print, and not enough filament for the print running."""
from __future__ import annotations

from homeassistant.components.binary_sensor import BinarySensorDeviceClass, BinarySensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import PixxelSpoolConfigEntry
from .entity import PrinterEntity, each_printer, sync_platform


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data
    entry.async_on_unload(sync_platform(coordinator, add, lambda data: each_printer(
        data, lambda pid, p: [Ready(coordinator, pid), Short(coordinator, pid)])))


class Ready(PrinterEntity, BinarySensorEntity):
    """On: the printer is free and the next print of the queue waits (clear the build plate, then start it). The queue
    starts prints only with advanced control: without it an entry is never counted off, so this would repeat."""
    needs_advanced = True

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "ready")

    @property
    def is_on(self):
        return bool((self.printer or {}).get("ready"))


class Short(PrinterEntity, BinarySensorEntity):
    """On: the print running needs more of a filament than the AMS has."""
    _attr_device_class = BinarySensorDeviceClass.PROBLEM

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "short")

    @property
    def is_on(self):
        return bool((self.printer or {}).get("short"))

    @property
    def extra_state_attributes(self):
        return {"missing": [{"spool": x.get("spool") or x.get("slot"), "need_g": x.get("need_g"), "have_g": x.get("have_g")}
                            for x in (self.printer or {}).get("short") or []]}
