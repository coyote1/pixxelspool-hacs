"""PixxelSpool: filament stock and print queue for Bambu Lab printers, as entities in Home Assistant."""
from __future__ import annotations

from aiohttp import CookieJar

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.aiohttp_client import async_create_clientsession

from .api import PixxelSpoolApi
from .const import CONF_PASSWORD, CONF_URL
from .coordinator import PixxelSpoolCoordinator
from .entity import hub_fields

PLATFORMS = [Platform.SENSOR, Platform.BINARY_SENSOR, Platform.BUTTON, Platform.SWITCH, Platform.SELECT, Platform.EVENT]

type PixxelSpoolConfigEntry = ConfigEntry[PixxelSpoolCoordinator]


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry) -> bool:
    # an own cookie jar: the login cookie of PixxelSpool (with an app password), also for an address like 192.168.x.x
    session = async_create_clientsession(hass, cookie_jar=CookieJar(unsafe=True))
    api = PixxelSpoolApi(session, entry.data[CONF_URL], entry.data.get(CONF_PASSWORD, ""))
    coordinator = PixxelSpoolCoordinator(hass, entry, api)
    await coordinator.async_config_entry_first_refresh()
    # the PixxelSpool device first: the printers' devices point to it
    hub = dr.async_get(hass).async_get_or_create(config_entry_id=entry.entry_id, **hub_fields(coordinator))
    coordinator.hub_id = hub.id
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_create_background_task(hass, coordinator.listen(), "pixxelspool live channel")
    return True


async def async_unload_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry) -> bool:
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
