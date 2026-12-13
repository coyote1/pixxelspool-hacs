"""Set up PixxelSpool: its address, and the app password if one is set."""
from __future__ import annotations

from typing import Any

import voluptuous as vol
from aiohttp import CookieJar

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
from homeassistant.helpers.aiohttp_client import async_create_clientsession

from .api import PixxelSpoolApi, PixxelSpoolAuthError, PixxelSpoolError
from .const import CONF_PASSWORD, CONF_URL, DOMAIN


class PixxelSpoolConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def _check(self, url: str, password: str) -> str | None:
        """None when PixxelSpool answers (and the password fits), else the error key."""
        api = PixxelSpoolApi(async_create_clientsession(self.hass, cookie_jar=CookieJar(unsafe=True)), url, password)
        try:
            if (await api.info()).get("enabled"):
                await api.login()
            await api.printers()
        except PixxelSpoolAuthError:
            return "invalid_auth"
        except PixxelSpoolError:
            return "cannot_connect"
        return None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            url = user_input[CONF_URL].strip().rstrip("/")
            if "://" not in url:
                url = "http://" + url
            await self.async_set_unique_id(url.lower())
            self._abort_if_unique_id_configured()
            error = await self._check(url, user_input.get(CONF_PASSWORD, ""))
            if error:
                errors["base"] = error
            else:
                return self.async_create_entry(title="PixxelSpool", data={CONF_URL: url, CONF_PASSWORD: user_input.get(CONF_PASSWORD, "")})
        schema = vol.Schema({vol.Required(CONF_URL, default=(user_input or {}).get(CONF_URL, "http://homeassistant.local:8000")): str,
                             vol.Optional(CONF_PASSWORD, default=""): str})
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors)

    async def async_step_reauth(self, entry_data: dict[str, Any]) -> ConfigFlowResult:
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        entry = self._get_reauth_entry()
        if user_input is not None:
            error = await self._check(entry.data[CONF_URL], user_input[CONF_PASSWORD])
            if error:
                errors["base"] = error
            else:
                return self.async_update_reload_and_abort(entry, data_updates={CONF_PASSWORD: user_input[CONF_PASSWORD]})
        return self.async_show_form(step_id="reauth_confirm", data_schema=vol.Schema({vol.Required(CONF_PASSWORD): str}), errors=errors)
