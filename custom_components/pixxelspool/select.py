"""The print speed of each printer (advanced control in PixxelSpool)."""
from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import PixxelSpoolConfigEntry
from .const import ACTIVE
from .entity import PrinterEntity, each_printer, sync_platform

LEVELS = ["silent", "standard", "sport", "ludicrous"]       # Bambu's levels 1–4


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data
    entry.async_on_unload(sync_platform(coordinator, add, lambda data: each_printer(data, lambda pid, p: [Speed(coordinator, pid)])))


class Speed(PrinterEntity, SelectEntity):
    _attr_options = LEVELS
    _attr_icon = "mdi:speedometer"
    needs_advanced = True

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "speed")

    @property
    def available(self) -> bool:
        p = self.printer or {}
        return super().available and self.advanced and bool(p.get("connected")) and p.get("state") in ACTIVE and not p.get("locked")

    @property
    def current_option(self):
        lvl = (self.printer or {}).get("speed")
        return LEVELS[lvl - 1] if isinstance(lvl, int) and 1 <= lvl <= 4 else None

    async def async_select_option(self, option: str) -> None:
        await self.call(self.coordinator.api.control(self.printer_id, "speed", level=LEVELS.index(option) + 1))
