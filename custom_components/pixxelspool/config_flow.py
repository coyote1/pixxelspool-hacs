"""Set up PixxelSpool: its address, and the pairing code from its options (PixxelSpool › Options › Devices and connections › Home Assistant › In Home Assistant)."""
from __future__ import annotations

import logging
import re
from typing import Any

from aiohttp import CookieJar
import voluptuous as vol

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
from homeassistant.helpers.aiohttp_client import async_create_clientsession, async_get_clientsession

from .api import PixxelSpoolApi, PixxelSpoolAuthError, PixxelSpoolError, PixxelSpoolInvalidCode, PixxelSpoolTooManyLinks, PixxelSpoolTooOld
from .const import CONF_CODE, CONF_KEY, CONF_PASSWORD, CONF_URL, DOMAIN

_LOGGER = logging.getLogger(__name__)
APP_URL = "http://127.0.0.1:8000"       # PixxelSpool as an app of this Home Assistant (both are in the machine's own network)


def _clean(url: str) -> str:
    url = re.split(r"[?#]", url.strip())[0].rstrip("/")      # copied from the browser: without #… and ?…
    return url if "://" in url else "http://" + url


class PixxelSpoolConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def _pair(self, url: str, code: str) -> tuple[str | None, str]:
        """(error key or None, key): pairs with the code. No other request before or after it: with "Direct access" off
        in the Home Assistant app only the pairing is open, and once PixxelSpool has handed out the key it keeps the
        link, so the key must not be thrown away (the first refresh of the entry deals with a server not ready yet)."""
        api = PixxelSpoolApi(async_get_clientsession(self.hass), url)
        try:
            key = await api.pair(code.strip(), self.hass.config.location_name or "Home Assistant")
        except PixxelSpoolTooOld:
            return "too_old", ""
        except PixxelSpoolInvalidCode:
            return "invalid_code", ""
        except PixxelSpoolTooManyLinks:
            return "too_many_links", ""
        except PixxelSpoolError as err:
            _LOGGER.warning("Pairing with PixxelSpool at %s failed: %s", url, err)
            return "cannot_connect", ""
        return None, key

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            url = _clean(user_input[CONF_URL])
            # a window left after a wrong code (page loaded again, app closed) stays in progress until Home Assistant restarts: it must
            # not be in the way of the next try. Two at once can't both pair, the code works once
            await self.async_set_unique_id(url.lower(), raise_on_progress=False)
            self._abort_if_unique_id_configured()
            error, key = await self._pair(url, user_input[CONF_CODE])
            if error:
                errors["base"] = error
            else:
                return self.async_create_entry(title="PixxelSpool", data={CONF_URL: url, CONF_KEY: key})
        app = APP_URL if "hassio" in self.hass.config.components else "http://homeassistant.local:8000"
        schema = vol.Schema({vol.Required(CONF_URL, default=(user_input or {}).get(CONF_URL, app)): str,
                             vol.Required(CONF_CODE): str})
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors,
                                    description_placeholders={"example_ha": app, "example_ip": "http://192.168.1.20:8000"})

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Another address for the same PixxelSpool: the pairing and all entities stay."""
        errors: dict[str, str] = {}
        entry = self._get_reconfigure_entry()
        if user_input is not None:
            url = _clean(user_input[CONF_URL])
            if any(e.entry_id != entry.entry_id and e.unique_id == url.lower() for e in self._async_current_entries()):
                return self.async_abort(reason="already_configured")
            old = not entry.data.get(CONF_KEY)       # a setup from before pairing: signs in with the app password
            session = async_create_clientsession(self.hass, cookie_jar=CookieJar(unsafe=True)) if old else async_get_clientsession(self.hass)
            try:
                await PixxelSpoolApi(session, url, entry.data.get(CONF_PASSWORD, ""), entry.data.get(CONF_KEY, "")).state()
            except PixxelSpoolAuthError:
                errors["base"] = "not_this_one"
            except PixxelSpoolError as err:
                _LOGGER.warning("PixxelSpool at %s: %s", url, err)
                errors["base"] = "cannot_connect"
            else:
                return self.async_update_reload_and_abort(entry, unique_id=url.lower(), data_updates={CONF_URL: url})
        schema = vol.Schema({vol.Required(CONF_URL, default=(user_input or entry.data)[CONF_URL]): str})
        return self.async_show_form(step_id="reconfigure", data_schema=schema, errors=errors,
                                    description_placeholders={"example_ha": APP_URL, "example_ip": "http://192.168.1.20:8000"})

    async def async_step_reauth(self, entry_data: dict[str, Any]) -> ConfigFlowResult:
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The key was removed in PixxelSpool, or a setup from before pairing: pair (again) with a new code."""
        errors: dict[str, str] = {}
        entry = self._get_reauth_entry()
        if user_input is not None:
            error, key = await self._pair(entry.data[CONF_URL], user_input[CONF_CODE])
            if error:
                errors["base"] = error
            else:
                return self.async_update_reload_and_abort(entry, data_updates={CONF_KEY: key, CONF_PASSWORD: ""})
        return self.async_show_form(step_id="reauth_confirm", data_schema=vol.Schema({vol.Required(CONF_CODE): str}), errors=errors)
