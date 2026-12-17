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
# the switch in Options › Entities in Home Assistant each entity follows (settings.HA_ENTITIES in PixxelSpool)
TOGGLE = {"state": "status", "remaining": "time_left", "short": "not_enough_filament", "pause": "pause_resume",
          "resume": "pause_resume", "bed_up": "bed", "bed_down": "bed", "head_up": "bed", "head_down": "bed"}


class Switchable:
    """An entity that can be switched off in PixxelSpool."""
    toggle: str | None = None
    needs_advanced = False

    def wanted(self, data: dict) -> bool:
        return self.toggle not in (data.get("off") or []) and (not self.needs_advanced or bool(data.get("advanced")))


def want_id(entity, *parts: str) -> None:
    """Ask for an English entity id (the domain is the platform module: sensor.py → sensor)."""
    domain = type(entity).__module__.rsplit(".", 1)[-1]
    entity.entity_id = f"{domain}.{slugify(' '.join(['pixxelspool', *[OBJECT.get(x, x) for x in parts if x]]))}"
    entity.coordinator.wanted[entity._attr_unique_id] = entity.entity_id


def hub_fields(coordinator: PixxelSpoolCoordinator) -> dict:
    """The PixxelSpool device, as keyword arguments (for the device registry and DeviceInfo alike)."""
    entry = coordinator.config_entry
    ver = (coordinator.data or {}).get("version")
    return {"identifiers": {(DOMAIN, entry.entry_id)}, "name": "PixxelSpool", "manufacturer": "pixxelhoff",
            "model": "PixxelSpool", "configuration_url": entry.data["url"], **({"sw_version": str(ver)} if ver else {})}


def hub_device(coordinator: PixxelSpoolCoordinator) -> DeviceInfo:
    return DeviceInfo(**hub_fields(coordinator))


class PixxelSpoolEntity(Switchable, CoordinatorEntity[PixxelSpoolCoordinator]):
    _attr_has_entity_name = True

    def __init__(self, coordinator: PixxelSpoolCoordinator, key: str) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{key}"
        self._attr_translation_key = key
        self._attr_device_info = hub_device(coordinator)
        self.toggle = key
        want_id(self, key)


class PrinterEntity(Switchable, CoordinatorEntity[PixxelSpoolCoordinator]):
    """An entity of one printer that PixxelSpool is connected to."""
    _attr_has_entity_name = True

    def __init__(self, coordinator: PixxelSpoolCoordinator, printer_id: str, key: str) -> None:
        super().__init__(coordinator)
        entry_id = coordinator.config_entry.entry_id
        self.printer_id = printer_id
        p = self.printer or {}
        self._attr_unique_id = f"{entry_id}_{printer_id}_{key}"
        self._attr_translation_key = key
        self.toggle = TOGGLE.get(key, key)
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


class SpoolEntity(Switchable, CoordinatorEntity[PixxelSpoolCoordinator]):
    """An entity of one spool of the stock (all on one device "Spools", below PixxelSpool)."""
    _attr_has_entity_name = True
    toggle = "spool_entities"

    def __init__(self, coordinator: PixxelSpoolCoordinator, spool_id) -> None:
        super().__init__(coordinator)
        entry_id = coordinator.config_entry.entry_id
        self.spool_id = spool_id
        self._attr_unique_id = f"{entry_id}_spool_{spool_id}"
        want_id(self, "spool", str(spool_id))
        via = {"via_device_id": coordinator.hub_id} if VIA_ID else {"via_device": (DOMAIN, entry_id)}
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, f"{entry_id}_spools")}, translation_key="spools",
                                            manufacturer="pixxelhoff", model="PixxelSpool", **via)

    @property
    def spool(self) -> dict | None:
        return next((sp for sp in (self.coordinator.data or {}).get("spools") or [] if sp.get("id") == self.spool_id), None)

    @property
    def available(self) -> bool:
        return super().available and self.spool is not None

    def wanted(self, data: dict) -> bool:
        return super().wanted(data) and any(sp.get("id") == self.spool_id for sp in data.get("spools") or [])


def sync_platform(coordinator: PixxelSpoolCoordinator, add, make) -> callable:
    """Keep a platform's entities in step with PixxelSpool: make() gives every entity there could be now; those switched
    on (Options › Entities in Home Assistant, advanced control for the control ones) are added, the others removed."""
    from homeassistant.helpers import entity_registry as er
    added: dict = {}

    def sync() -> None:
        data = coordinator.data or {}
        reg = er.async_get(coordinator.hass)
        new = []
        made = set()
        for ent in make(data):
            uid = ent.unique_id
            made.add(uid)
            if ent.wanted(data):
                if uid not in added:
                    added[uid] = ent
                    new.append(ent)
            else:
                old = added.pop(uid, None)
                domain = type(ent).__module__.rsplit(".", 1)[-1]
                if eid := reg.async_get_entity_id(domain, DOMAIN, uid):
                    reg.async_remove(eid)          # gone from Home Assistant, not just unavailable
                elif old is not None:
                    coordinator.hass.async_create_task(old.async_remove())
        # a printer gone from PixxelSpool whose device was deleted by hand: forget its entities, so they come back
        # if the printer does (gone only for a while, e.g. AMS slots while the printer is off, they stay as they are)
        for uid in [u for u in added if u not in made]:
            if not reg.async_get_entity_id(type(added[uid]).__module__.rsplit(".", 1)[-1], DOMAIN, uid):
                added.pop(uid)
        if new:
            add(new)

    sync()
    return coordinator.async_add_listener(sync)


def each_printer(data: dict, make) -> list:
    return [e for pid, p in data.get("printers", {}).items() for e in make(pid, p)]
