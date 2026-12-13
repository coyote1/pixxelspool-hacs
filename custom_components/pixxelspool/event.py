"""One event entity for automations: a print finished or failed, the next print of the queue waits, not enough
filament, a color to buy again."""
from __future__ import annotations

from homeassistant.components.event import EventEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import PixxelSpoolConfigEntry
from .const import EVENT_TYPES
from .entity import PixxelSpoolEntity


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    add([PixxelSpoolEvent(entry.runtime_data)])


class PixxelSpoolEvent(PixxelSpoolEntity, EventEntity):
    _attr_event_types = EVENT_TYPES
    _attr_icon = "mdi:printer-3d"

    def __init__(self, coordinator):
        super().__init__(coordinator, "events")

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(self.coordinator.add_event_listener(self._got))

    @callback
    def _got(self, kind: str, data: dict) -> None:
        self._trigger_event(kind, data)
        self.async_write_ha_state()
