"""Buttons of each printer, all only with advanced control in PixxelSpool: start the next print of the queue (pressing
it says the build plate is empty), pause, resume, stop, home and move the bed."""
from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import PixxelSpoolConfigEntry
from .const import ACTIVE
from .entity import PrinterEntity, each_printer, sync_platform

# key, icon, what it does, only while printing (True) / only while not printing (False)
CONTROLS = [
    ("pause", "mdi:pause", lambda api, pid: api.control(pid, "pause"), True),
    ("resume", "mdi:play", lambda api, pid: api.control(pid, "resume"), True),
    ("stop", "mdi:stop", lambda api, pid: api.control(pid, "stop"), True),
    ("home", "mdi:home-import-outline", lambda api, pid: api.home(pid), False),
    ("bed_up", "mdi:arrow-up-bold", lambda api, pid: api.move_bed(pid, -10), False),
    ("bed_down", "mdi:arrow-down-bold", lambda api, pid: api.move_bed(pid, 10), False),
]
# on the A1 the bed does not go up and down, the print head does (minus is still "nozzle closer to the bed")
BED_SLINGER = ("A1", "A1 mini")
HEAD = {"bed_up": ("head_down", "mdi:arrow-down-bold"), "bed_down": ("head_up", "mdi:arrow-up-bold")}


def controls(p: dict) -> list:
    if p.get("model") not in BED_SLINGER:
        return CONTROLS
    return [(*HEAD[k], run, printing) if k in HEAD else (k, icon, run, printing) for k, icon, run, printing in CONTROLS]


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data
    entry.async_on_unload(sync_platform(coordinator, add, lambda data: each_printer(
        data, lambda pid, p: [StartNext(coordinator, pid)] + [Control(coordinator, pid, *c) for c in controls(p)])))


class StartNext(PrinterEntity, ButtonEntity):
    """Starts prints, so only with advanced control (and a printer that takes commands)."""
    _attr_icon = "mdi:printer-3d"
    needs_advanced = True

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "start_next")

    @property
    def available(self) -> bool:
        p = self.printer or {}
        return bool(super().available and self.advanced and p.get("connected") and not p.get("locked"))

    async def async_press(self) -> None:
        await self.call(self.coordinator.api.start_next(self.printer_id))


class Control(PrinterEntity, ButtonEntity):
    """A command of advanced control (unavailable while it does not fit: pause only while printing …)."""
    needs_advanced = True

    def __init__(self, coordinator, pid, key, icon, run, printing):
        super().__init__(coordinator, pid, key)
        self._attr_icon, self._run, self._printing = icon, run, printing

    @property
    def available(self) -> bool:
        p = self.printer or {}
        if not (super().available and self.advanced and p.get("connected") and not p.get("locked")):
            return False
        return (p.get("state") in ACTIVE) == self._printing

    async def async_press(self) -> None:
        await self.call(self._run(self.coordinator.api, self.printer_id))
