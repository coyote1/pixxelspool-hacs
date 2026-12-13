"""Buttons: start the next print of the queue on a printer (pressing it says the build plate is empty)."""
from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import PixxelSpoolConfigEntry
from .api import PixxelSpoolError
from .entity import PrinterEntity


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data
    known: set[str] = set()

    def new_printers() -> None:
        ents = []
        for pid in coordinator.data.get("printers", {}):
            if pid not in known:
                known.add(pid)
                ents.append(StartNext(coordinator, pid))
        if ents:
            add(ents)

    new_printers()
    entry.async_on_unload(coordinator.async_add_listener(new_printers))


class StartNext(PrinterEntity, ButtonEntity):
    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "start_next")

    async def async_press(self) -> None:
        try:
            await self.coordinator.api.start_next(self.printer_id)
        except PixxelSpoolError as err:
            raise HomeAssistantError(str(err)) from err
        await self.coordinator.async_request_refresh()
