# Changelog

## 0.4.2 – First release

The first release of the PixxelSpool integration for Home Assistant. Needs PixxelSpool 1.3.1-alpha.1 or newer.

- **Devices and entities:** PixxelSpool itself (spools, free storage slots, colors to buy again, filament used and its
  cost today) and each printer (status, progress, time left, the current spool, each AMS slot with its spool,
  *Not enough filament*, the light).
- **Events for automations:** print finished, print failed, not enough filament, spool almost empty, spool empty,
  below the minimum stock.
- **With advanced control in PixxelSpool:** the print queue, the next print per printer, *Ready for the next print*,
  a *Start next print* button, and pause, resume, stop, home, move the bed and print speed.
- **Pairing with a 6-digit code** from PixxelSpool: Home Assistant gets a key of its own, your app password never goes
  into Home Assistant.
- **Live:** changes arrive at once over PixxelSpool's live channel, with a check every 30 seconds as well.
- Entity ids in English, names in English or German, following your Home Assistant.
