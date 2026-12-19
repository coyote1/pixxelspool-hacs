# Changelog

## Unreleased

- **Cards for your dashboard:** printers with progress, AMS slots in the color of their spool, your storage as a shelf of
  colors, what to buy and what is on the way. All on one card or each on its own: *Add card* → **PixxelSpool**, with a
  preview of your own spools and nothing to set up. Light, dark or in the colors
  of your theme, in English, German, Spanish, French and Dutch. Idea and first version: @mohoel, thank you!
- **New sensor *Spools in storage*:** every spool as a list, for the card and your own templates. Needs PixxelSpool
  1.4.0-beta.1 or newer. Also by @mohoel.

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
