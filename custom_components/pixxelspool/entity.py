"""Shared parts of PixxelSpool's entities: one device for PixxelSpool, one for each printer."""
from __future__ import annotations

import re

from yarl import URL

from homeassistant.const import MAJOR_VERSION, MINOR_VERSION
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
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


def link(url: str) -> str:
    """The address for a browser: 127.0.0.1 is right for Home Assistant only, on a phone or computer it is that device."""
    u = URL(url)
    return str(u.with_host("homeassistant.local")).rstrip("/") if u.host in ("127.0.0.1", "localhost", "::1") else url


APP_PAGE = re.compile(r"[a-z0-9]+_pixxelspool")      # the app's name in Home Assistant: where it was installed from comes first


def app_page(hass: HomeAssistant) -> str:
    """The page of the PixxelSpool app in Home Assistant's sidebar ("" without one). It also opens away from home."""
    pages = [p for p in hass.data.get("frontend_panels") or {} if APP_PAGE.fullmatch(p)]
    return min(pages, key=lambda p: p.startswith("local_"), default="")      # one installed by hand for a test comes last


def open_url(coordinator: PixxelSpoolCoordinator) -> str:
    """What a link to PixxelSpool opens: its page in Home Assistant, otherwise its own address."""
    page = app_page(coordinator.hass) if coordinator.app else ""
    return f"homeassistant://{page}" if page else link(coordinator.config_entry.data["url"])


def find_device(devices: dr.DeviceRegistry, entry_id: str, identifier: tuple[str, str]) -> dr.DeviceEntry | None:
    """The device with this identifier. Newer versions of Home Assistant look within one entry (async_get_device is gone
    in 2027.8), older ones only have the other call."""
    if hasattr(devices, "async_get_device_by_identifier"):
        return devices.async_get_device_by_identifier(identifier, entry_id)
    return devices.async_get_device(identifiers={identifier})


def hub_fields(coordinator: PixxelSpoolCoordinator) -> dict:
    """The PixxelSpool device, as keyword arguments (for the device registry and DeviceInfo alike)."""
    entry = coordinator.config_entry
    ver = (coordinator.data or {}).get("version")
    return {"identifiers": {(DOMAIN, entry.entry_id)}, "name": "PixxelSpool", "manufacturer": "pixxelhoff",
            "model": "PixxelSpool", "configuration_url": open_url(coordinator), **({"sw_version": str(ver)} if ver else {})}


def hub_device(coordinator: PixxelSpoolCoordinator) -> DeviceInfo:
    return DeviceInfo(**hub_fields(coordinator))


def spools_device(coordinator: PixxelSpoolCoordinator) -> tuple[str, str]:
    """The device the sensors of the single spools belong to: a hundred of them would bury PixxelSpool's own entities."""
    return DOMAIN, f"{coordinator.config_entry.entry_id}_spools"


class SpoolEntity(CoordinatorEntity[PixxelSpoolCoordinator]):
    """An entity of one spool, by its number in PixxelSpool. It lives as long as the spool is not used up."""
    _attr_has_entity_name = True

    def __init__(self, coordinator: PixxelSpoolCoordinator, spool: dict) -> None:
        super().__init__(coordinator)
        entry_id = coordinator.config_entry.entry_id
        self.spool_id = spool["id"]
        self.spool = spool
        self._attr_unique_id = f"{spool_prefix(coordinator)}{self.spool_id}"
        want_id(self, "spool", str(self.spool_id))
        via = {"via_device_id": coordinator.hub_id} if VIA_ID else {"via_device": (DOMAIN, entry_id)}
        self._attr_device_info = DeviceInfo(identifiers={spools_device(coordinator)}, translation_key="spools",
                                            manufacturer="pixxelhoff", model="PixxelSpool", **via)

    def wanted(self, data: dict) -> bool:
        return True         # each_spool() only gives the ones that are

    @property
    def name(self) -> str:
        """With the number, as PixxelSpool shows it: several spools of one color have the same name. Fork: number and brand first."""
        name, brand = self.spool.get("name") or "", self.spool.get("brand") or ""
        if brand and not name.casefold().startswith(brand.casefold()):     # other brands have it in the line already
            name = f"{brand} {name}"
        return f"#{self.spool_id} {name}".strip()

    @callback
    def _handle_coordinator_update(self) -> None:
        self.spool = next((s for s in each_spool(self.coordinator.data or {}) if s["id"] == self.spool_id), self.spool)
        super()._handle_coordinator_update()


def spool_prefix(coordinator: PixxelSpoolCoordinator) -> str:
    return f"{coordinator.config_entry.entry_id}_spool_"


def each_spool(data: dict) -> list:
    """The spools that get a sensor: none unless switched on in PixxelSpool (Options › Entities in Home Assistant)."""
    return [s for s in data.get("storage") or [] if s.get("id") is not None] if "each_spool" in (data.get("extra") or []) else []


def forget_spools(coordinator: PixxelSpoolCoordinator) -> None:
    """Remove the sensors of spools that are used up or deleted, all of them with their device once the switch is off.
    Goes by the registry, so it also finds what changed while Home Assistant was not running. Has to run before
    sync_platform: a spool that comes back then gets a new sensor."""
    from homeassistant.helpers import entity_registry as er
    data = coordinator.data or {}
    # an older PixxelSpool (this integration updated first, or after going back): says nothing about the spools
    if "storage" not in data or "extra" not in data:
        return
    reg, prefix = er.async_get(coordinator.hass), spool_prefix(coordinator)
    here = {f"{prefix}{s['id']}" for s in each_spool(data)}
    for ent in er.async_entries_for_config_entry(reg, coordinator.config_entry.entry_id):
        if ent.unique_id.startswith(prefix) and ent.unique_id not in here:
            reg.async_remove(ent.entity_id)
    if not here:
        devices = dr.async_get(coordinator.hass)
        if dev := find_device(devices, coordinator.config_entry.entry_id, spools_device(coordinator)):
            devices.async_remove_device(dev.id)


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
        # at once: async_request_refresh waits up to 10 s after another refresh, a switch jumps back in the dashboard until then
        await self.coordinator.async_refresh()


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
