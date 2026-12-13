"""PixxelSpool: filament stock and print queue for Bambu Lab printers, as entities in Home Assistant."""
from __future__ import annotations

from aiohttp import CookieJar

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_create_clientsession

from .api import PixxelSpoolApi
from .const import CONF_KEY, CONF_PASSWORD, CONF_URL
from .coordinator import PixxelSpoolCoordinator
from .entity import hub_fields

PLATFORMS = [Platform.SENSOR, Platform.BINARY_SENSOR, Platform.BUTTON, Platform.SWITCH, Platform.SELECT, Platform.EVENT]

type PixxelSpoolConfigEntry = ConfigEntry[PixxelSpoolCoordinator]


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry) -> bool:
    # an own cookie jar: the login cookie of PixxelSpool (with an app password), also for an address like 192.168.x.x
    session = async_create_clientsession(hass, cookie_jar=CookieJar(unsafe=True))
    api = PixxelSpoolApi(session, entry.data[CONF_URL], entry.data.get(CONF_PASSWORD, ""), entry.data.get(CONF_KEY, ""))
    coordinator = PixxelSpoolCoordinator(hass, entry, api)
    await coordinator.async_config_entry_first_refresh()
    # the PixxelSpool device first: the printers' devices point to it
    hub = dr.async_get(hass).async_get_or_create(config_entry_id=entry.entry_id, **hub_fields(coordinator))
    coordinator.hub_id = hub.id
    entry.runtime_data = coordinator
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


async def async_unload_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry) -> bool:
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
