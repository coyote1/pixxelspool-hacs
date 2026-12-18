# PixxelSpool for Home Assistant

This integration connects [PixxelSpool](https://github.com/pixxelhoff/PixxelSpool) to Home Assistant as devices and entities.

> **This is only the connection to Home Assistant, not PixxelSpool itself.**
> PixxelSpool runs as its own server. Install it first, in one of these ways:
>
> - as a **Home Assistant app** ([pixxelspool-ha](https://github.com/pixxelhoff/pixxelspool-ha)), recommended
> - with **Docker**
> - on a **Raspberry Pi**
> - on **Windows or a Mac**: this works too, but only while that computer is on
>
> Then add this integration and point it to that server.

> Early test version. Entities will still change.

## What you get

Always, also without advanced control in PixxelSpool:

- **PixxelSpool:** spools, free storage slots, colors to buy again, filament used and its cost today
- **Each printer:** status, progress, time left, the current spool, each AMS slot with its spool, *Not enough filament*
- **Each printer:** its light
- **Events** for automations: print finished, print failed, not enough filament, spool almost empty, spool empty, below the minimum stock

Only with advanced control on in PixxelSpool (Options › Printer), else these entities are not created:

- **The print queue**, and for each printer the next print from it and *Ready for the next print*, plus the event *next print waits*
- **Each printer:** a button **Start next print**. Pressing it says the build plate is empty: put it on a wireless button or into an automation.
- **Each printer:** pause, resume, stop, home, move the bed, print speed

Which entities are created you choose in PixxelSpool: Options › PixxelSpool → Home Assistant › Entities. What you switch off there disappears from Home Assistant.

Entity ids are always English (`sensor.pixxelspool_h2c_progress`); the names follow the language of your Home Assistant.

Changes come at once: the integration listens to PixxelSpool's live channel and asks every 30 seconds as well.

## Install

1. In PixxelSpool: Options › PixxelSpool → Home Assistant › **Pair Home Assistant**. A 6-digit code appears (valid for 10 minutes).
2. In Home Assistant: Settings › Marketplace › **Add from link**: `https://github.com/pixxelhoff/pixxelspool-hacs`
3. Install **PixxelSpool** there. Its setup opens by itself: enter the address of your PixxelSpool server
   (e.g. `http://homeassistant.local:8000` for the app) and the code.

Home Assistant before 2026.11 has no Marketplace yet: add this repository in HACS as a custom repository
(*Integration*), install it, restart Home Assistant and add **PixxelSpool** under Settings › Devices & services.

Home Assistant gets its own key in exchange for the code. Your app password never goes into Home Assistant, and
PixxelSpool lists the paired Home Assistant installations: unpair one there and its key stops working at once.
