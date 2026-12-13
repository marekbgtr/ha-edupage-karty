"""Read tomorrow separately using the configured school's existing client."""
import logging
import re
from datetime import timedelta
from html import unescape

import voluptuous as vol
from homeassistant.components.sensor import PLATFORM_SCHEMA, SensorEntity
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.util import dt as dt_util

_LOGGER = logging.getLogger(__name__)
SCAN_INTERVAL = timedelta(minutes=30)
PLATFORM_SCHEMA = PLATFORM_SCHEMA.extend({
    vol.Required("name"): cv.string,
    vol.Required("timetable"): cv.entity_id,
    vol.Required("class_name"): vol.All(cv.string, vol.Length(min=1)),
})


async def async_setup_platform(hass, config, async_add_entities, discovery_info=None):
    async_add_entities([Tomorrow(config)], True)


def normalize(value):
    return re.sub(r"[.\s]", "", value).casefold()


def changes_for(rows, school_class, date):
    result = {"date": date.isoformat(), "student": {"class_names": [school_class]}}
    total = 0
    for row in rows or []:
        classes = re.split(r"[,;/]", unescape(str(row.change_class)))
        if not any(normalize(c) == normalize(school_class) for c in classes):
            continue
        total += 1
        key = f"change_{total}_"
        period = row.lesson_n
        if isinstance(period, (tuple, list)):
            period = "–".join(map(str, period))
        result[key + "class"] = school_class
        result[key + "lesson"] = period
        result[key + "title"] = unescape(str(row.title or "Zmena rozvrhu"))
        action = getattr(row.action, "value", row.action)
        result[key + "action"] = {"add": "Pridané", "change": "Zmena", "remove": "Odpadá"}.get(action, "")
    return total, result


class Tomorrow(SensorEntity):
    _attr_icon = "mdi:calendar-arrow-right"
    _attr_available = False

    def __init__(self, config):
        self._attr_name = config["name"]
        self.calendar = config["timetable"]
        self.school_class = config["class_name"]
        self._attr_unique_id = f"edupage_zajtra_{self.calendar}"

    async def async_update(self):
        self._attr_available = False
        self._attr_extra_state_attributes = {}
        self._attr_native_value = None
        entry = er.async_get(self.hass).async_get(self.calendar)
        if not entry or entry.platform != "homeassistantedupage":
            return
        coordinator = self.hass.data.get("homeassistantedupage", {}).get(entry.config_entry_id)
        if not coordinator:
            return
        try:
            async with coordinator.fetch_lock:
                tomorrow = dt_util.now().date() + timedelta(days=1)
                rows = await coordinator.edupage.get_timetable_changes(tomorrow)
                count, attrs = changes_for(rows, self.school_class, tomorrow)
        except Exception as exc:
            _LOGGER.warning("Suplovanie zajtra sa nepodarilo načítať (%s)", type(exc).__name__)
            return
        self._attr_native_value = count
        self._attr_extra_state_attributes = attrs
        self._attr_available = True
