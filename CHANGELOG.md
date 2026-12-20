# Changelog

## 0.5.2 (fork coyote1)

- Upstream 0.5.0 merged: dashboard cards, *Spools in storage*, AMS HT and fixes (below), next to the
  sensor per spool of this fork. Needs PixxelSpool 1.4.0-beta.1 or newer from coyote1/PixxelSpool for both.

## 0.5.1

- Spool sensors: the brand is part of the name ("#3 Bambu Lab PLA Basic Orange").
- The color swatch as entity picture now shows (it was cut off by the frontend's CSS).

## 0.5.0-spools – Each spool as an entity (fork coyote1)

- **One sensor per spool** (`sensor.pixxelspool_spool_<id>`), like Spoolman's integration, on a device *PixxelSpool Spools*:
  the state is what is left in grams; color (hex and name), material, brand, line, percent left, full weight, where it is
  (storage slot or AMS slot and printer), NFC tag, last weighing and when it was opened as attributes, a swatch of its
  color as the picture.
- Spools used up or deleted in PixxelSpool disappear from Home Assistant; new ones appear at once.
- Can be switched off in PixxelSpool: Options › Entities in Home Assistant › *Each spool*.
- Needs a PixxelSpool that sends the spool list (coyote1/PixxelSpool); an older one simply shows no spool sensors.

## 0.5.0 – Cards for your dashboard

- **Cards for your dashboard:** printers with progress, AMS slots in the color of their spool, your storage as a shelf of
  colors, what to buy and what is on the way. All on one card or each on its own: *Add card* → **PixxelSpool**, with a
  preview of your own spools and nothing to set up. Idea and first version: @mohoel, thank you!
- **Five small cards on top:** *Mini* (one line per printer), *Next print* with a button to start it, *Find a spool* (its
  slot lights up on the shelf), *Nearly empty* and *Usage* of the last 7 days.
- **Three looks:** PixxelSpool in light and dark, the colors of your theme, or *Bubble style* for dashboards made with Bubble
  Card. In English, German, Spanish, French and Dutch.
- **New sensor *Spools in storage*:** every spool as a list, for the card and your own templates. Needs PixxelSpool
  1.4.0-beta.1 or newer. Also by @mohoel.
- **AMS HT:** its slot has a readable name and shows on the cards.
- **Fixed:** *Print finished* and *Print failed* also arrive when the printer was offline for a moment before the end; another
  language in PixxelSpool no longer triggers *Spool almost empty* again for every color; an address copied from the browser works
  for pairing.
- ***To buy*** no longer counts colors that are already on the way.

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
