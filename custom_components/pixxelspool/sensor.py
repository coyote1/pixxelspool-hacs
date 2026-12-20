"""Sensors: stock, usage and the print queue of PixxelSpool; state, spool and AMS slots of each printer."""
from __future__ import annotations

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.const import PERCENTAGE, UnitOfMass, UnitOfTime
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity import EntityCategory
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import dt as dt_util

from . import PixxelSpoolConfigEntry
import base64
import re

from homeassistant.util import slugify

from .entity import PixxelSpoolEntity, PrinterEntity, SpoolEntity, each_printer, sync_platform, want_id

STATES = ["idle", "prepare", "running", "pause", "finish", "failed", "slicing", "offline", "unknown"]
# PixxelSpool keeps the currency as the symbol people know (Options): Home Assistant wants the ISO 4217 code
CURRENCIES = {"€": "EUR", "$": "USD", "£": "GBP", "CHF": "CHF"}


async def async_setup_entry(hass: HomeAssistant, entry: PixxelSpoolConfigEntry, add: AddEntitiesCallback) -> None:
    coordinator = entry.runtime_data

    def printer(pid, p):
        return [PrinterState(coordinator, pid), PrinterProgress(coordinator, pid), PrinterRemaining(coordinator, pid),
                PrinterNext(coordinator, pid), CurrentSpool(coordinator, pid)] \
            + [SlotSensor(coordinator, pid, s["key"], s.get("name"), s.get("external")) for s in p.get("slots") or [] if s.get("key")]

    def make(data):
        return [QueueCount(coordinator), Spools(coordinator)] + ([Storage(coordinator)] if "storage" in data else []) + [FreeSlots(coordinator), Shopping(coordinator),
                UsedToday(coordinator), CostToday(coordinator)] + each_printer(data, printer)

    entry.async_on_unload(sync_platform(coordinator, add, make))

    def spools(data):
        """Every spool PixxelSpool lists, and those still in Home Assistant that it no longer lists (used up or deleted):
        these are not wanted any more, so sync_platform removes them."""
        if "spools" not in data:            # a PixxelSpool without the list: leave the entities as they are
            return []
        from homeassistant.helpers import entity_registry as er
        ids = [sp["id"] for sp in data["spools"] if sp.get("id") is not None]
        prefix = f"{entry.entry_id}_spool_"
        for ent in er.async_entries_for_config_entry(er.async_get(hass), entry.entry_id):
            rest = ent.unique_id[len(prefix):] if ent.domain == "sensor" and ent.unique_id.startswith(prefix) else ""
            if rest.isdigit() and int(rest) not in ids:
                ids.append(int(rest))
        return [SpoolSensor(coordinator, i) for i in ids]

    entry.async_on_unload(sync_platform(coordinator, add, spools))


def spool_attrs(sp: dict | None) -> dict:
    sp = sp or {}
    return {"color": sp.get("hex"), "line": sp.get("line"), "color_name": sp.get("color_name"), "remaining_g": sp.get("remain_g"),
            "remaining_pct": sp.get("remain_pct"), "storage_slot": sp.get("slot"), "spool_id": sp.get("id"), "bambu_no": sp.get("bambu_no"),
            **({"colors": sp["colors"]} if sp.get("colors") else {})}


# ------------------------------------------------------------ PixxelSpool
class HubSensor(PixxelSpoolEntity, SensorEntity):
    def __init__(self, coordinator, key):
        super().__init__(coordinator, key)

    @property
    def d(self) -> dict:
        return self.coordinator.data or {}


class QueueCount(HubSensor):
    """The print queue: it starts prints only with advanced control in PixxelSpool, so only then."""
    _attr_state_class = SensorStateClass.MEASUREMENT
    needs_advanced = True

    def __init__(self, coordinator):
        super().__init__(coordinator, "queue")

    @property
    def native_value(self):
        return len(self.d.get("queue") or [])

    @property
    def extra_state_attributes(self):
        names = {pid: p.get("name") for pid, p in self.d.get("printers", {}).items()}
        return {"prints": [{"name": e.get("name"), "plate": e.get("plate"), "printer": names.get(e.get("printer")) or e.get("printer"),
                            "ready": bool(e.get("ready"))} for e in self.d.get("queue") or []]}


class Spools(HubSensor):
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator):
        super().__init__(coordinator, "spools")

    @property
    def native_value(self):
        return (self.d.get("stock") or {}).get("spools")

    @property
    def extra_state_attributes(self):
        s = self.d.get("stock") or {}
        return {"in_ams": s.get("in_ams"), "overflow": s.get("overflow"), "without_tag": s.get("unscanned")}


class Storage(HubSensor):
    """Every spool in storage as a list, with the shelves it lies in: for the dashboard card and templates. Too long for
    the recorder (16 KB per state, a spool has about 300 bytes), so only the number goes into the history.
    Not there with a PixxelSpool that does not send it yet (idea and first version: mohoel)."""
    _attr_state_class = SensorStateClass.MEASUREMENT
    _unrecorded_attributes = frozenset({"spools", "shelves"})

    def __init__(self, coordinator):
        super().__init__(coordinator, "storage")

    @property
    def native_value(self):
        return len(self.d.get("storage") or [])

    @property
    def extra_state_attributes(self):
        return {"spools": [{"name": s.get("name"), **spool_attrs(s), "brand": s.get("brand"), "material": s.get("material"),
                            "cabinet": s.get("cabinet"), "location": s.get("location"), **({"refill": True} if s.get("refill") else {})}
                           for s in self.d.get("storage") or []],
                "shelves": self.d.get("shelves") or []}


class FreeSlots(HubSensor):
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator):
        super().__init__(coordinator, "free_slots")

    @property
    def native_value(self):
        return (self.d.get("stock") or {}).get("free")

    @property
    def extra_state_attributes(self):
        s = self.d.get("stock") or {}
        return {"slots": s.get("slots"), "used": s.get("used")}


class Shopping(HubSensor):
    """Colors to buy: below the minimum stock, the last spool almost empty or used up, and the ones on the shopping list
    (why: below_min, low, used_up, noted, ordered)."""

    def __init__(self, coordinator):
        super().__init__(coordinator, "shopping")

    @property
    def native_value(self):
        # what is on the way already is not to buy any more (the card still needs it in "colors")
        return len({x.get("product") or x.get("name") for x in self.d.get("shopping") or [] if x.get("why") != "ordered"})

    @property
    def extra_state_attributes(self):
        return {"colors": [{"name": x.get("name"), "color": x.get("hex"), "why": x.get("why"), **({"qty": x["qty"]} if x.get("qty") else {})}
                           for x in self.d.get("shopping") or []]}


class UsedToday(HubSensor):
    """Starts at 0 every day; it can also go down during the day (a print deleted or corrected), which is no new day."""
    _attr_device_class = SensorDeviceClass.WEIGHT
    _attr_native_unit_of_measurement = UnitOfMass.GRAMS
    _attr_state_class = SensorStateClass.TOTAL
    _unrecorded_attributes = frozenset({"days", "currency"})

    def __init__(self, coordinator):
        super().__init__(coordinator, "used_today")

    @property
    def last_reset(self):
        return dt_util.start_of_local_day()

    @property
    def native_value(self):
        return (self.d.get("today") or {}).get("grams")

    @property
    def extra_state_attributes(self):
        return {"prints": (self.d.get("today") or {}).get("prints"),
                **({"days": self.d["days"], "currency": self.d.get("currency")} if self.d.get("days") else {})}


class CostToday(HubSensor):
    def __init__(self, coordinator):
        super().__init__(coordinator, "cost_today")

    @property
    def _currency(self) -> tuple[str, bool]:
        """(unit, whether it is an ISO code): an own symbol (kr, zł …) stays as it is, without the monetary class."""
        c = str(self.d.get("currency") or "€").strip()
        if c in CURRENCIES:
            return CURRENCIES[c], True
        return c, bool(re.fullmatch(r"[A-Z]{3}", c))

    @property
    def device_class(self):
        return SensorDeviceClass.MONETARY if self._currency[1] else None

    @property
    def native_unit_of_measurement(self):
        return self._currency[0]

    @property
    def native_value(self):
        return (self.d.get("today") or {}).get("cost")


# ------------------------------------------------------------ printers
class PrinterState(PrinterEntity, SensorEntity):
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = STATES

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "state")

    @property
    def native_value(self):
        p = self.printer or {}
        if not p.get("connected"):
            return "offline"
        s = p.get("state") or "idle"
        return s if s in STATES else "unknown"

    @property
    def extra_state_attributes(self):
        p = self.printer or {}
        return {"job": p.get("job"), "layer": p.get("layer"), "layers": p.get("layers")}


class PrinterProgress(PrinterEntity, SensorEntity):
    _attr_native_unit_of_measurement = PERCENTAGE
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "progress")

    @property
    def native_value(self):
        p = self.printer or {}
        return round(float(p.get("progress") or 0), 1) if p.get("connected") else None


class PrinterRemaining(PrinterEntity, SensorEntity):
    _attr_device_class = SensorDeviceClass.DURATION
    _attr_native_unit_of_measurement = UnitOfTime.MINUTES

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "remaining")

    @property
    def native_value(self):
        p = self.printer or {}
        return int(p.get("remaining_min") or 0) if p.get("connected") else None


class PrinterNext(PrinterEntity, SensorEntity):
    """The print of the queue that comes next on this printer (only with advanced control, as the queue)."""
    needs_advanced = True
    _unrecorded_attributes = frozenset({"after"})

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "next_print")

    @property
    def native_value(self):
        e = (self.printer or {}).get("next")
        return (e.get("name") or "").removesuffix(".gcode.3mf") or None if e else None

    @property
    def extra_state_attributes(self):
        e = (self.printer or {}).get("next") or {}
        # the rest of the queue on this printer: its own prints and those any free printer takes, as PixxelSpool plans them
        after = [x.get("name") for x in (self.coordinator.data or {}).get("queue") or []
                 if (x.get("printer_now") or x.get("printer")) == self.printer_id and x.get("id") != e.get("id")] if e else []
        return {"plate": e.get("plate"), "grams": e.get("grams"), "minutes": e.get("minutes"), "ready": bool((self.printer or {}).get("ready")),
                **({"colors": e["colors"]} if e.get("colors") else {}), **({"held": True} if e.get("held") else {}), "after": after}


class CurrentSpool(PrinterEntity, SensorEntity):
    """The spool the printer prints from right now."""

    def __init__(self, coordinator, pid):
        super().__init__(coordinator, pid, "current_spool")

    @property
    def _slot(self):
        return (self.printer or {}).get("current") or {}

    @property
    def native_value(self):
        s = self._slot
        return (s.get("spool") or {}).get("name") or s.get("type") or None

    @property
    def extra_state_attributes(self):
        s = self._slot
        return {"slot": s.get("name"), **spool_attrs(s.get("spool")), "color": (s.get("spool") or {}).get("hex") or s.get("color")}


class SlotSensor(PrinterEntity, SensorEntity):
    """One AMS slot (or external holder): which spool is in it."""

    def __init__(self, coordinator, pid, key, name, external):
        super().__init__(coordinator, pid, "slot")
        self.coordinator.wanted.pop(self._attr_unique_id, None)
        self.key = key
        self._attr_unique_id = f"{self._attr_unique_id}_{key}"
        self._attr_icon = "mdi:printer-3d-nozzle"
        # PixxelSpool names them in English ("AMS 1 · Slot 2", "AMS HT 1", "External spool 2"): translated here
        name = name or key
        if m := re.fullmatch(r"AMS (\S+) · Slot (\d+)", name):
            self._attr_translation_key, self._attr_translation_placeholders = "ams_slot", {"ams": m[1], "slot": m[2]}
        elif m := re.fullmatch(r"AMS HT (\d+)", name):      # one slot each
            self._attr_translation_key, self._attr_translation_placeholders = "ams_ht", {"n": m[1]}
        elif m := re.fullmatch(r"External spool( \d+)?", name):
            self._attr_translation_key, self._attr_translation_placeholders = "external_spool", {"n": m[1] or ""}
        else:
            self._attr_translation_key, self._attr_name = None, name
        want_id(self, slugify((self.printer or {}).get("name") or pid), slugify(name))
        self.toggle = "external_spools" if external else "ams_slots"      # external holders: off unless switched on
        if external:
            self._attr_entity_category = EntityCategory.DIAGNOSTIC

    @property
    def _slot(self):
        return next((s for s in (self.printer or {}).get("slots") or [] if s.get("key") == self.key), None)

    @property
    def available(self) -> bool:
        return super().available and self._slot is not None

    @property
    def native_value(self):
        s = self._slot or {}
        return (s.get("spool") or {}).get("name") or s.get("type") or ("occupied" if s.get("occupied") else "empty")

    @property
    def extra_state_attributes(self):
        s = self._slot or {}
        return {"slot": s.get("name"), **spool_attrs(s.get("spool")), "color": (s.get("spool") or {}).get("hex") or s.get("color"),
                "material": s.get("type"), "active": s.get("active")}


# ------------------------------------------------------------ each spool (like Spoolman's integration)
def color_picture(hex_: str | None) -> str | None:
    """A round swatch of the spool's color as the entity picture. Base64: the frontend puts it into a CSS url() without
    quotes, where the spaces and quotes of a plain SVG would break it."""
    if not hex_ or not re.fullmatch(r"#[0-9A-Fa-f]{6}", hex_[:7]):
        return None
    svg = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>"
           f"<circle cx='16' cy='16' r='15' fill='{hex_[:7]}' stroke='#888' stroke-width='1'/></svg>")
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()


class SpoolSensor(SpoolEntity, SensorEntity):
    """One spool of the stock: what is left of it in grams; color, material, brand and where it is as attributes."""
    _attr_device_class = SensorDeviceClass.WEIGHT
    _attr_native_unit_of_measurement = UnitOfMass.GRAMS
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_suggested_display_precision = 0
    _attr_icon = "mdi:printer-3d-nozzle"

    @property
    def name(self):
        sp = self.spool or {}
        name, brand = sp.get("name") or "", sp.get("brand") or ""
        if brand and not name.casefold().startswith(brand.casefold()):     # other brands have it in the line already
            name = f"{brand} {name}"
        return f"#{self.spool_id} {name}".strip()

    @property
    def native_value(self):
        return (self.spool or {}).get("remain_g")

    @property
    def entity_picture(self):
        return color_picture((self.spool or {}).get("hex"))

    @property
    def extra_state_attributes(self):
        sp = self.spool or {}
        printers = (self.coordinator.data or {}).get("printers") or {}
        return {"spool_id": sp.get("id"), "color": sp.get("hex"), "color_name": sp.get("color_name"), "material": sp.get("material"),
                "brand": sp.get("brand"), "line": sp.get("line"), "remaining_pct": sp.get("remain_pct"), "full_g": sp.get("full_g"),
                "location": sp.get("location"), "storage_slot": sp.get("slot"), "ams_slot": sp.get("ams"),
                "printer": (printers.get(sp.get("printer")) or {}).get("name") or sp.get("printer"), "status": sp.get("status"),
                "nfc_tag": sp.get("tag"), "bambu_no": sp.get("bambu_no"), "measured_g": sp.get("measured_g"),
                "measured_at": sp.get("measured_at"), "opened_at": sp.get("opened_at")}
