"""Shared parts of PixxelSpool's entities: one device for PixxelSpool, one for each printer."""
from __future__ import annotations

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import PixxelSpoolCoordinator


def hub_device(coordinator: PixxelSpoolCoordinator) -> DeviceInfo:
    entry = coordinator.config_entry
    return DeviceInfo(identifiers={(DOMAIN, entry.entry_id)}, name="PixxelSpool", manufacturer="pixxelhoff",
                      model="PixxelSpool", configuration_url=entry.data["url"])


class PixxelSpoolEntity(CoordinatorEntity[PixxelSpoolCoordinator]):
    _attr_has_entity_name = True

    def __init__(self, coordinator: PixxelSpoolCoordinator, key: str) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{key}"
        self._attr_translation_key = key
        self._attr_device_info = hub_device(coordinator)


class PrinterEntity(CoordinatorEntity[PixxelSpoolCoordinator]):
    """An entity of one printer that PixxelSpool is connected to."""
    _attr_has_entity_name = True

    def __init__(self, coordinator: PixxelSpoolCoordinator, printer_id: str, key: str) -> None:
        super().__init__(coordinator)
        entry_id = coordinator.config_entry.entry_id
        self.printer_id = printer_id
        p = self.printer or {}
        self._attr_unique_id = f"{entry_id}_{printer_id}_{key}"
        self._attr_translation_key = key
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, f"{entry_id}_{printer_id}")},
                                            name=p.get("printer_name") or printer_id, manufacturer="Bambu Lab",
                                            model=p.get("model") or None, via_device=(DOMAIN, entry_id))

    @property
    def printer(self) -> dict | None:
        return (self.coordinator.data or {}).get("printers", {}).get(self.printer_id)

    @property
    def available(self) -> bool:
        return super().available and self.printer is not None
