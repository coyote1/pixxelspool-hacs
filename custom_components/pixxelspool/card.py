"""The PixxelSpool card for dashboards: served by the integration and loaded by Home Assistant's frontend by itself, so
nobody has to add a resource (frontend/pixxelspool-card.js)."""
from __future__ import annotations

import hashlib
from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import DOMAIN

URL = f"/{DOMAIN}_card"
FOLDER = Path(__file__).parent / "frontend"


async def async_add_card(hass: HomeAssistant) -> None:
    """Once per start of Home Assistant; the address changes with the file, so browsers never keep an old card."""
    if hass.data.get(f"{DOMAIN}_card"):
        return
    hass.data[f"{DOMAIN}_card"] = True
    data = await hass.async_add_executor_job((FOLDER / "pixxelspool-card.js").read_bytes)
    await hass.http.async_register_static_paths([StaticPathConfig(URL, str(FOLDER), True)])
    add_extra_js_url(hass, f"{URL}/pixxelspool-card.js?v={hashlib.sha256(data).hexdigest()[:10]}")
