"""Shared parts of PixxelSpool's entities: one device for PixxelSpool, one for each printer."""
from __future__ import annotations

from homeassistant.const import MAJOR_VERSION, MINOR_VERSION
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from homeassistant.util import slugify

from .const import DOMAIN
from .coordinator import PixxelSpoolCoordinator

# since Home Assistant 2026.9 the parent device is given by its registry id (via_device is gone in 2027.8)
VIA_ID = (MAJOR_VERSION, MINOR_VERSION) >= (2026, 9)


# entity ids in English, whatever language Home Assistant shows the names in: sensor.pixxelspool_h2c_progress
OBJECT = {"state": "status", "remaining": "time_left", "short": "not_enough_filament", "ready": "ready_for_next_print"}


def want_id(entity, *parts: str) -> None:
    """Ask for an English entity id (the domain is the platform module: sensor.py → sensor)."""
    domain = type(entity).__module__.rsplit(".", 1)[-1]
    entity.entity_id = f"{domain}.{slugify(' '.join(['pixxelspool', *[OBJECT.get(x, x) for x in parts if x]]))}"
    entity.coordinator.wanted[entity._attr_unique_id] = entity.entity_id


def hub_fields(coordinator: PixxelSpoolCoordinator) -> dict:
    """The PixxelSpool device, as keyword arguments (for the device registry and DeviceInfo alike)."""
    entry = coordinator.config_entry
    return {"identifiers": {(DOMAIN, entry.entry_id)}, "name": "PixxelSpool", "manufacturer": "pixxelhoff",
            "model": "PixxelSpool", "configuration_url": entry.data["url"]}


def hub_device(coordinator: PixxelSpoolCoordinator) -> DeviceInfo:
    return DeviceInfo(**hub_fields(coordinator))


class PixxelSpoolEntity(CoordinatorEntity[PixxelSpoolCoordinator]):
    _attr_has_entity_name = True

    def __init__(self, coordinator: PixxelSpoolCoordinator, key: str) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{key}"
        self._attr_translation_key = key
        self._attr_device_info = hub_device(coordinator)
        want_id(self, key)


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
        want_id(self, slugify(p.get("name") or printer_id), key)
        via = {"via_device_id": coordinator.hub_id} if VIA_ID else {"via_device": (DOMAIN, entry_id)}
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, f"{entry_id}_{printer_id}")},
                                            name=p.get("name") or printer_id, manufacturer="Bambu Lab",
                                            model=p.get("model") or None, **via)

    @property
    def printer(self) -> dict | None:
        return (self.coordinator.data or {}).get("printers", {}).get(self.printer_id)

    @property
    def available(self) -> bool:
        return super().available and self.printer is not None

    @property
    def advanced(self) -> bool:
        """Advanced control is on in PixxelSpool (the printer in LAN-only mode with developer mode)."""
        return bool((self.coordinator.data or {}).get("advanced"))

    async def call(self, coro) -> None:
        """Send a command to PixxelSpool; its error text goes to Home Assistant."""
        from homeassistant.exceptions import HomeAssistantError
        from .api import PixxelSpoolError
        try:
            await coro
        except PixxelSpoolError as err:
            raise HomeAssistantError(str(err)) from err
        await self.coordinator.async_request_refresh()


def printer_platform(coordinator: PixxelSpoolCoordinator, add, make, advanced: bool = False) -> callable:
    """Add the entities make(pid, printer) returns for every printer, also for printers that come later.
    advanced: only once advanced control is on in PixxelSpool (fewer entities without it)."""
    known: set[str] = set()

    def new_printers() -> None:
        if advanced and not (coordinator.data or {}).get("advanced"):
            return
        ents = []
        for pid, p in (coordinator.data or {}).get("printers", {}).items():
            if pid not in known:
                known.add(pid)
                ents += make(pid, p)
        if ents:
            add(ents)

    new_printers()
    return coordinator.async_add_listener(new_printers)
