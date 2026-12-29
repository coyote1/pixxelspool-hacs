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

## What you get

Always, also without advanced control in PixxelSpool:

- **PixxelSpool:** spools, free storage slots, colors to buy again, filament used and its cost today
- **Each printer:** status, progress, time left, the current spool, each AMS slot, *Not enough filament*, its light. The external
  spool holders are off at first, switch them on under *Entities* (see below)
- **Each printer:** its camera, live, when it is switched on in PixxelSpool, and the picture of the print: the build plate of the
  running or last one (both need PixxelSpool 1.5 or newer)
- **Events** for automations: print started, paused (with the reason) and resumed, print finished, print failed, not enough filament, spool almost empty, spool empty, below the minimum stock

Only with advanced control on in PixxelSpool (Options › Devices and connections › Advanced control), else these entities are not created:

- **The print queue**, and for each printer the next print from it and *Ready for the next print*, plus the event *next print waits*.
  A print that starts by itself shows as the next print, with its time in the attribute `start_at` (PixxelSpool 1.5 or newer)
- **Each printer:** a button **Start next print**. Pressing it says the build plate is empty: put it on a wireless button or into an automation.
- **Each printer:** pause, resume, stop, home, move the bed or, on the A1 series, the print head, print speed

Which entities are created you choose in PixxelSpool: Options › Devices and connections › Home Assistant › In Home Assistant › Entities. What you switch off there disappears from Home Assistant.

Entity ids are always English (`sensor.pixxelspool_h2c_progress`); their names, the setup and the cards follow the
language of your Home Assistant: English, German, Spanish, French or Dutch.

Changes come at once: the integration listens to PixxelSpool's live channel and asks every 30 seconds as well.

## Dashboard cards

The integration brings its own cards. There is nothing to install or set up:

1. Open a dashboard, tap the pencil and choose *Add card*.
2. Search for **PixxelSpool**. Every card shows a preview with your own spools.
3. Tap the one you like and save.

| Card | Shows |
| --- | --- |
| **PixxelSpool** | Everything on one card |
| **PixxelSpool: Printers & AMS** | What is printing, when it is ready, and every AMS slot in the color of its spool |
| **PixxelSpool: Storage** | Your shelf, slot by slot: tap a color to see what is left and where it lies |
| **PixxelSpool: Shopping** | The colors to buy and the ones on the way |
| **PixxelSpool: Mini** | One line per printer, for a phone or a wall panel: tap it for the AMS |
| **PixxelSpool: Next print** | What comes next in the print queue, with the button *Plate is empty, start* |
| **PixxelSpool: Find a spool** | Type or tap a color and its slot lights up on the shelf |
| **PixxelSpool: Filaments** | Every filament as a list, by brand, material, color or spool number: number, count and what is left. Tap a row for its spools |
| **PixxelSpool: Nearly empty** | The spools that run out soon, with what is left |
| **PixxelSpool: Usage** | Filament, cost and electricity of the last 7 days |

*Next print* needs advanced control in PixxelSpool. Starting takes two taps, so nobody starts a print by accident.

The button with the camera opens the live picture on the card, a tap on it opens it large. *Always show the camera* keeps it open.

In the editor of a card you can pick one printer or one shelf, hide parts and choose the look: PixxelSpool, the colors of your
Home Assistant theme, or *Bubble style*, which goes with dashboards made with Bubble Card and takes over the colors and corners
you set for it (own code, not connected with the Bubble Card project). In YAML:

```yaml
type: custom:pixxelspool-card   # or pixxelspool-printer-card, -storage-card, -shopping-card,
                                # -mini-card, -next-card, -find-card, -list-card, -low-card, -usage-card
title: Workshop          # instead of PixxelSpool
printer: H2C             # only this printer
shelf: Left              # only this shelf
show_title: true
show_printer: true       # also show_ams, show_storage, show_shopping
show_camera: false       # true: the live picture is always open
below: 15                # pixxelspool-low-card: from how many percent on
sort: brand              # pixxelspool-list-card: or material, color, number
style: pixxelspool       # or bubble, theme
```

The storage, the filament list and the last 7 days need PixxelSpool 1.4.0-beta.1 or newer. The idea and the first version of the cards come from
[@mohoel](https://github.com/mohoel), thank you!

### The picture of the print

`image.pixxelspool_h2c_print_picture` changes with every print. As a tile, with the print as its icon:

```yaml
type: tile
entity: image.pixxelspool_h2c_print_picture
show_entity_picture: true
```

In a message to your phone it is the picture: `image: /api/image_proxy/image.pixxelspool_h2c_print_picture`.

### The storage in templates

`sensor.pixxelspool_storage` counts the spools and lists them in its attribute `spools`, each with `name`, `line`, `brand`,
`material`, `color_name`, `color` (and `colors` with several), `bambu_no`, `remaining_pct`, `remaining_g`, `storage_slot`, `cabinet`, `location` (`storage`,
`overflow`, `ams` or `none`), `spool_id` and `refill` if it is one. The list is not kept in the history, only the number.

```jinja
{{ state_attr("sensor.pixxelspool_storage", "spools") | selectattr("material", "eq", "PETG") | map(attribute="name") | join(", ") }}
```

### A sensor for each spool

Off at first, because a full storage quickly makes a hundred of them. Switch on *One sensor for each spool* in PixxelSpool
(Options › Devices and connections › Home Assistant › In Home Assistant › Entities), from PixxelSpool 1.4.1 on. They get a device of
their own, *PixxelSpool Spools*.

`sensor.pixxelspool_spool_12` is the spool with the number 12 in PixxelSpool. Its state is what is left in grams, its attributes are
`color`, `colors`, `color_name`, `line`, `material`, `brand`, `bambu_no`, `remaining_pct`, `storage_slot`, `cabinet`, `location`, `printer`,
`ams_slot`, `refill` and `spool_id`. This fork adds `full_g`, `status`, `nfc_tag`, `measured_g`, `measured_at` and `opened_at`, and
`location` is the AMS or storage slot itself. When a spool is used up, its sensor disappears from Home Assistant.

## Blueprints

Ready-made automations. Tap *Import blueprint*, choose your phone or light and save. They need this integration from 0.6.0 on
and Home Assistant 2024.12 or newer.

| Blueprint | What it does | |
| --- | --- | --- |
| **Message when a print is finished** | On your phone and watch, with what the printer's camera sees, or the picture of the print. Also for failed prints, for all printers or only some. | [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fpixxelhoff%2Fpixxelspool-hacs%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fpixxelspool%2Fprint_message.yaml) |
| **Light off after a print** | Switches the printer's light off some time after the print, once the bed has had time to cool down. Stays on when the next print begins. | [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fpixxelhoff%2Fpixxelspool-hacs%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fpixxelspool%2Flight_off.yaml) |
| **Message when filament runs low** | Not enough filament for the running print, a spool almost empty or empty, a color below its minimum stock. You choose which. | [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fpixxelhoff%2Fpixxelspool-hacs%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fpixxelspool%2Ffilament_message.yaml) |

The messages come in English, German, Spanish, French or Dutch. Make one automation for each phone.

PixxelSpool can also send messages through the Home Assistant app by itself, without an automation: Options › Alerts and
notifications › Push notifications. Those have buttons, for example *Back in its slot*. Use one way or the other, else messages arrive twice.

## Install

Needs Home Assistant 2024.12 or newer and PixxelSpool 1.3.1 or newer.

1. In PixxelSpool: Options › Devices and connections › Home Assistant › In Home Assistant › **Pair Home Assistant**. A 6-digit code appears (valid for 10 minutes).
2. In Home Assistant: Settings › Marketplace › **Add from link**: `https://github.com/pixxelhoff/pixxelspool-hacs`
3. Install **PixxelSpool** there. Its setup opens by itself: enter the address of your PixxelSpool server
   (`http://127.0.0.1:8000` if it runs as an app on this Home Assistant, otherwise e.g. `http://192.168.1.20:8000`) and the code.
   Its address has changed? Settings › Devices & services › PixxelSpool › ⋮ › *Reconfigure*.

Home Assistant before 2026.11 has no Marketplace yet: add this repository in HACS as a custom repository
(*Integration*), install it, restart Home Assistant and add **PixxelSpool** under Settings › Devices & services.

Home Assistant gets its own key in exchange for the code. Your app password never goes into Home Assistant, and
PixxelSpool lists the paired Home Assistant installations: unpair one there and its key stops working at once.
