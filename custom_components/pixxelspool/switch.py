"""The chamber light of each printer."""
from __future__ import annotations

from homeassistant.components.switch import SwitchEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import PixxelSpoolConfigEntry
from .entity import PrinterEntity, each_printer, sync_platform


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data
    entry.async_on_unload(sync_platform(coordinator, add, lambda data: each_printer(
        data, lambda pid, p: [Light(coordinator, pid)] if p.get("light") else [])))


class Light(PrinterEntity, SwitchEntity):
    _attr_icon = "mdi:lightbulb"

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "light")

    @property
    def available(self) -> bool:
        p = self.printer or {}
        return super().available and bool(p.get("connected") and p.get("light"))

    @property
    def is_on(self):
        return (self.printer or {}).get("light") == "on"

    async def async_turn_on(self, **kwargs) -> None:
        await self.call(self.coordinator.api.light(self.printer_id, True))

    async def async_turn_off(self, **kwargs) -> None:
        await self.call(self.coordinator.api.light(self.printer_id, False))
