"""One event entity for automations: a print started, paused, finished or failed, the next print of the queue waits, not enough
filament, a color to buy again."""
from __future__ import annotations

from homeassistant.components.event import EventEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import PixxelSpoolConfigEntry
from .const import EVENT_TYPES
from .entity import PixxelSpoolEntity, sync_platform


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data
    entry.async_on_unload(sync_platform(coordinator, add, lambda data: [PixxelSpoolEvent(coordinator)]))


class PixxelSpoolEvent(PixxelSpoolEntity, EventEntity):
    _attr_event_types = EVENT_TYPES
    _attr_icon = "mdi:printer-3d"

    def __init__(self, coordinator):
        super().__init__(coordinator, "events")

    def wanted(self, data: dict) -> bool:
        """There as long as one of its events is switched on in PixxelSpool."""
        off = data.get("off") or []
        return any(f"event_{t}" not in off for t in EVENT_TYPES)

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(self.coordinator.add_event_listener(self._got))

    @callback
    def _got(self, kind: str, data: dict) -> None:
        before = self.state
        self._trigger_event(kind, data)
        # its state is the time in milliseconds: older versions of Home Assistant give two events told at once the same one,
        # and automations then miss the second
        for _ in range(100_000):
            if self.state != before:
                break
            self._trigger_event(kind, data)
        self.async_write_ha_state()
