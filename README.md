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

- **PixxelSpool:** spools, free storage slots, colors to buy again, filament used and its cost today, the print queue
- **Each printer:** status, progress, time left, the current spool, each AMS slot with its spool, the next print from the queue
- **Each printer:** *Ready for the next print* and *Not enough filament*
- **Each printer:** a button **Start next print**. Pressing it says the build plate is empty: put it on a wireless button or into an automation.
- **Each printer:** its light
- **With advanced control on in PixxelSpool:** pause, resume, stop, home, move the bed, print speed. Without it these entities are not created.
- **Events** for automations: print finished, print failed, next print waits, not enough filament, spool almost empty, spool empty, below the minimum stock

Which entities are created you choose in PixxelSpool: Options › Entities in Home Assistant.

Entity ids are always English (`sensor.pixxelspool_h2c_progress`); the names follow the language of your Home Assistant.

Changes come at once: the integration listens to PixxelSpool's live channel and asks every 30 seconds as well.

## Install

1. In HACS: ⋮ › Custom repositories › add this repository as *Integration*.
2. Install **PixxelSpool** and restart Home Assistant.
3. In PixxelSpool: Options › PixxelSpool → Home Assistant › **Pair Home Assistant**. A 6-digit code appears (valid for 10 minutes).
4. Settings › Devices & services › Add integration › **PixxelSpool**, enter the address of your PixxelSpool server
   (e.g. `http://homeassistant.local:8000` for the app) and the code.

Home Assistant gets its own key in exchange for the code. Your app password never goes into Home Assistant, and
PixxelSpool lists the paired Home Assistant installations: unpair one there and its key stops working at once.
