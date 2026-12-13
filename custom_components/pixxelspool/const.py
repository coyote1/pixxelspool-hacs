"""Constants for the PixxelSpool integration."""
from datetime import timedelta

DOMAIN = "pixxelspool"
CONF_URL = "url"
CONF_PASSWORD = "password"
SCAN_INTERVAL = timedelta(seconds=30)     # also listens to PixxelSpool's live channel: changes come at once
EVENT_TYPES = ["print_finished", "print_failed", "queue_ready", "not_enough_filament", "spool_low", "spool_empty", "below_min"]
ACTIVE = ("prepare", "running", "pause", "slicing")
