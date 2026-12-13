"""PixxelSpool: filament stock and print queue for Bambu Lab printers, as entities in Home Assistant."""
from __future__ import annotations

from aiohttp import CookieJar

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_create_clientsession

from .api import PixxelSpoolApi
from .const import CONF_PASSWORD, CONF_URL
from .coordinator import PixxelSpoolCoordinator

PLATFORMS = [Platform.SENSOR, Platform.BUTTON]

type PixxelSpoolConfigEntry = ConfigEntry[PixxelSpoolCoordinator]


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry) -> bool:
    # an own cookie jar: the login cookie of PixxelSpool (with an app password), also for an address like 192.168.x.x
    session = async_create_clientsession(hass, cookie_jar=CookieJar(unsafe=True))
    api = PixxelSpoolApi(session, entry.data[CONF_URL], entry.data.get(CONF_PASSWORD, ""))
    coordinator = PixxelSpoolCoordinator(hass, entry, api)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry) -> bool:
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
