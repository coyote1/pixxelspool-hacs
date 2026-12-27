"""PixxelSpool: filament stock and print queue for Bambu Lab printers, as entities in Home Assistant."""
from __future__ import annotations

from aiohttp import CookieJar

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_create_clientsession, async_get_clientsession

from .api import PixxelSpoolApi, same_machine
from .card import async_add_card
from .const import CONF_KEY, CONF_PASSWORD, CONF_URL, DOMAIN
from .coordinator import PixxelSpoolCoordinator
from .entity import each_spool, find_device, hub_fields, open_url

PLATFORMS = [Platform.SENSOR, Platform.BINARY_SENSOR, Platform.BUTTON, Platform.SWITCH,
             Platform.SELECT, Platform.EVENT, Platform.CAMERA, Platform.IMAGE]

type PixxelSpoolConfigEntry = ConfigEntry[PixxelSpoolCoordinator]


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry) -> bool:
    await async_add_card(hass)      # before the first connection: a dashboard keeps its cards while PixxelSpool is off
    if entry.data.get(CONF_KEY):
        session = async_get_clientsession(hass)      # the key goes in a header: no cookies needed
    else:
        # setups from before pairing: an own cookie jar for the login cookie of PixxelSpool (with an app password),
        # also for an address like 192.168.x.x. Home Assistant lets go of it by itself when the entry is unloaded
        session = async_create_clientsession(hass, cookie_jar=CookieJar(unsafe=True))
    api = PixxelSpoolApi(session, entry.data[CONF_URL], entry.data.get(CONF_PASSWORD, ""), entry.data.get(CONF_KEY, ""),
                         other=same_machine(entry.data[CONF_URL]) if "hassio" in hass.config.components else "")
    coordinator = PixxelSpoolCoordinator(hass, entry, api)
    await coordinator.async_config_entry_first_refresh()
    coordinator.app = "hassio" in hass.config.components and await api.is_app()
    # the PixxelSpool device first: the printers' devices point to it
    devices = dr.async_get(hass)
    hub = devices.async_get_or_create(config_entry_id=entry.entry_id, **hub_fields(coordinator))
    coordinator.hub_id = hub.id
    entry.runtime_data = coordinator

    def version() -> None:
        """Keep the devices in step: PixxelSpool's version and page, and the names and models of the printers."""
        if (dev := devices.async_get(hub.id)) and dev.configuration_url != (url := open_url(coordinator)):      # its page came or went
            devices.async_update_device(hub.id, configuration_url=url)
        ver = str((coordinator.data or {}).get("version") or "")
        if ver and (dev := devices.async_get(hub.id)) and dev.sw_version != ver:
            devices.async_update_device(hub.id, sw_version=ver)
        for pid, p in ((coordinator.data or {}).get("printers") or {}).items():       # renamed in PixxelSpool
            dev = find_device(devices, entry.entry_id, (DOMAIN, f"{entry.entry_id}_{pid}"))
            if dev and p.get("name") and dev.name != p["name"]:
                devices.async_update_device(dev.id, name=p["name"])
            if dev and p.get("model") and dev.model != p["model"]:
                devices.async_update_device(dev.id, model=p["model"])
    entry.async_on_unload(coordinator.async_add_listener(version))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_create_background_task(hass, coordinator.listen(), "pixxelspool live channel")
    if not entry.data.get("english_ids"):
        _english_ids(hass, entry, coordinator.wanted)
    return True


def _english_ids(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, wanted: dict) -> None:
    """Once: entities of 0.2.1 and older got their ids from the names in Home Assistant's language (and the area):
    give them the English ids. Ids renamed by hand later stay as they are."""
    reg = er.async_get(hass)
    for ent in er.async_entries_for_config_entry(reg, entry.entry_id):
        new = wanted.get(ent.unique_id)
        if new and ent.entity_id != new and not reg.async_get(new):
            try:
                reg.async_update_entity(ent.entity_id, new_entity_id=new)
            except ValueError:
                pass
    hass.config_entries.async_update_entry(entry, data={**entry.data, "english_ids": True})


async def async_remove_config_entry_device(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, device: dr.DeviceEntry) -> bool:
    """A printer's device can be deleted by hand once PixxelSpool no longer has that printer; PixxelSpool's own never."""
    coordinator = getattr(entry, "runtime_data", None)
    printers = ((coordinator.data or {}).get("printers") or {}) if coordinator else {}
    prefix = f"{entry.entry_id}_"
    for domain, ident in device.identifiers:
        if domain != DOMAIN:
            continue
        if ident == f"{prefix}spools" and each_spool(coordinator.data or {} if coordinator else {}):
            return False        # it goes by itself once the sensors for each spool are switched off
        if ident == entry.entry_id or (ident.startswith(prefix) and ident[len(prefix):] in printers):
            return False
    return True


async def async_unload_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry) -> bool:
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
