"""Sensors: the state of each printer and the print queue."""
from __future__ import annotations

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.const import PERCENTAGE, UnitOfTime
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import PixxelSpoolConfigEntry
from .entity import PixxelSpoolEntity, PrinterEntity

STATES = ["idle", "prepare", "running", "pause", "finish", "failed", "slicing", "offline", "unknown"]


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data
    known: set[str] = set()

    def new_printers() -> None:
        ents: list[SensorEntity] = []
        for pid in coordinator.data.get("printers", {}):
            if pid not in known:
                known.add(pid)
                ents += [PrinterState(coordinator, pid), PrinterProgress(coordinator, pid),
                         PrinterRemaining(coordinator, pid), PrinterNext(coordinator, pid)]
        if ents:
            add(ents)

    add([QueueCount(coordinator)])
    new_printers()
    entry.async_on_unload(coordinator.async_add_listener(new_printers))


class PrinterState(PrinterEntity, SensorEntity):
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = STATES

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "state")

    @property
    def native_value(self):
        p = self.printer or {}
        if not p.get("connected"):
            return "offline"
        s = p.get("state") or "idle"
        return s if s in STATES else "unknown"

    @property
    def extra_state_attributes(self):
        p = self.printer or {}
        return {"job": p.get("name") or None, "layer": p.get("layer"), "layers": p.get("layers")}


class PrinterProgress(PrinterEntity, SensorEntity):
    _attr_native_unit_of_measurement = PERCENTAGE
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "progress")

    @property
    def native_value(self):
        p = self.printer or {}
        return round(float(p.get("progress") or 0), 1) if p.get("connected") else None


class PrinterRemaining(PrinterEntity, SensorEntity):
    _attr_device_class = SensorDeviceClass.DURATION
    _attr_native_unit_of_measurement = UnitOfTime.MINUTES

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "remaining")

    @property
    def native_value(self):
        p = self.printer or {}
        return int(p.get("remaining_min") or 0) if p.get("connected") else None


class PrinterNext(PrinterEntity, SensorEntity):
    """The print of the queue that comes next on this printer."""

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "next_print")

    def _entry(self):
        data = self.coordinator.data or {}
        nid = (data.get("queue_printers", {}).get(self.printer_id) or {}).get("next")
        return next((e for e in (data.get("queue") or {}).get("entries") or [] if e.get("id") == nid), None) if nid else None

    @property
    def native_value(self):
        e = self._entry()
        return (e.get("name") or "").removesuffix(".gcode.3mf") or None if e else None

    @property
    def extra_state_attributes(self):
        e = self._entry() or {}
        return {"plate": e.get("plate"), "grams": e.get("grams"), "minutes": e.get("minutes"),
                "ready": e.get("ready") == self.printer_id}


class QueueCount(PixxelSpoolEntity, SensorEntity):
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator):
        super().__init__(coordinator, "queue")

    @property
    def native_value(self):
        return len(((self.coordinator.data or {}).get("queue") or {}).get("entries") or [])
