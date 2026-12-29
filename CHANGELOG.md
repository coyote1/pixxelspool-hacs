# Changelog

## 0.6.4 (fork coyote1)

- **Filaments card:** can also be sorted by the number of the spool. Then every spool has its own row, with its number in front.

## 0.6.3 (fork coyote1)

- **New card *PixxelSpool: Filaments*:** every filament as a list, sorted by brand, material or color (by hue, so *Schwarz* and *Black*
  are together). The same filament is one row with the numbers of its spools, how many there are and what is left in total; a tap shows
  each spool with its slot and opens it in PixxelSpool. The sorting last chosen stays on this device, `sort` sets the first one.

## 0.6.2 (fork coyote1)

- Upstream 0.6.1 merged (below): camera and picture of the print, new cards, more events, blueprints, links that stay in Home Assistant.
- **The sensor for each spool is upstream's now**, with the same entity ids as before. Kept from this fork: number and brand in the
  name, the color swatch, the statistics, `location` as the AMS or storage slot, and `full_g`, `status`, `nfc_tag`, `measured_g`,
  `measured_at` and `opened_at`. New: `cabinet`, `colors` and `refill`.
- Needs PixxelSpool 1.5 from coyote1/PixxelSpool. With an older one the spool sensors stay, but are unavailable: update PixxelSpool first.
- The switch in PixxelSpool is *One sensor for each spool* now; as it was before, it stays on or off.

## 0.6.1 – Links stay in Home Assistant

- **Fixed:** with PixxelSpool as a Home Assistant app, the links on the cards and on the device page open it in Home Assistant instead of
  the browser, so they also work away from home. For other installations, and users who may not open the app's page, nothing changes.

## 0.6.0 – The camera and a sensor for each spool

- **The camera of each printer** as an entity, live. It appears when the camera is switched on in PixxelSpool, and PixxelSpool connects to it
  only while somebody looks. Needs PixxelSpool 1.5 or newer.
- **The picture of the print** as an entity: the build plate of the running or last print, for cards, icons and messages. Needs PixxelSpool
  1.5 or newer.
- **The cards look like PixxelSpool now:** each printer has its ring with the progress, the slots of the AMS are bars in the color of the spool,
  filled as far as what is left, with a green frame around the one being printed from. The small card shows the colors of every AMS, also with
  more than one. In the storage, the spools that are in the AMS have a blue frame.
- **Both on the dashboard cards:** the running print is shown with its picture. The new button opens the camera on the card,
  a tap on the picture opens it large. *Always show the camera* is in the editor.
- **A sensor for each spool:** what is left in grams, with color, material, brand, its place in your storage and the printer and AMS slot
  it is in. For automations and cards of your own. Off at first, as a full storage quickly makes a hundred of them: switch it on in
  PixxelSpool under Options › Devices and connections › Home Assistant › In Home Assistant › Entities, *One sensor for each spool*.
  A spool that is used up disappears from Home Assistant by itself. Needs PixxelSpool 1.4.1 or newer.
- **Fixed:** with PixxelSpool as a Home Assistant app, all entities could be unavailable for some minutes after another app had
  restarted, as `homeassistant.local` led to the wrong address for a while. The connection now takes the direct way on the same machine
  then, and new setups suggest it right away. Found by @mohoel, thank you!
- **Three blueprints** for automations, imported with one tap from the README: a message with the camera picture when a print is finished
  or has failed, the light off some time after the print, and a message when filament runs low. The messages in English, German, Spanish,
  French or Dutch, on the phone and the watch.
- **Change the address:** Settings › Devices & services › PixxelSpool › ⋮ › *Reconfigure*. The pairing and all entities stay.
- **Planned prints:** a print that starts by itself at its time now shows as the next print, with the attribute `start_at` and the time on
  the card. Before, the card said there was nothing in the queue. Needs PixxelSpool 1.5 or newer.
- **Fixed:** *Time left* is unknown while a print prepares and the printer does not know it yet, instead of 0 minutes.
- **Fixed:** a printer renamed in PixxelSpool gets its new name in Home Assistant right away.
- **Setup and entities also in Spanish, French and Dutch**, following your Home Assistant. The entity ids stay as they are,
  and the attributes of the AMS slots, the current spool and the next print have readable names.
- **The cards say more** (needs PixxelSpool 1.5): why the printer paused or stopped, the humidity of each AMS and how long it still dries,
  and when the filament does not last for the running print. On the small card, a dot at the ring tells that there is something to read.
- **New events for automations:** print started, print paused (with the reason, needs PixxelSpool 1.5) and print resumed.
- **Fixed:** the cards no longer give a time when a paused print will be ready.
- **Calmer cards:** an update only moves what has changed. Larger touch targets, better on narrow cards, and the keyboard focus is always
  visible.
- **Fixed:** a double tap on *Plate is empty, start* no longer starts the print. It really takes two taps.
- **Fixed:** when the camera is switched off in PixxelSpool while somebody is watching, the picture ends and Home Assistant stops asking
  for it.
- **Fixed:** the end of a print is also told when PixxelSpool could not be reached right before, for example during an update. When an event
  comes, the status and the camera of the printer are already the new ones.
- **Fixed:** *Print head up* and *Print head down* of the A1 and A1 mini were the wrong way round: up moved the nozzle towards the build
  plate. Please do not use these two buttons before this version.
- **Fixed:** another printer model at the same place in PixxelSpool gets its own buttons (print head or bed), and its device the right model.
- **Fixed:** the light and the other controls show their new state at once. Used twice in a row, the switch jumped back for up to 10 seconds.
- **Fixed:** warnings in Home Assistant's log. Ready for Home Assistant 2027.8.
- **Fixed:** after an update of PixxelSpool to 1.5, spools used up earlier the same day are not reported as used up once more.
- **Fixed:** after a wrong pairing code and loading the page again, the setup stopped with *already_in_progress* until Home Assistant was
  restarted.
- **Fixed:** on *Next print*, when another print moves up between the two taps, the card asks for that one anew instead of starting it.
- **Fixed:** when two things happen at once, for example a spool is empty and its color below the minimum stock, automations also get the
  second event in older versions of Home Assistant.
- **Fixed:** a warning of Home Assistant's recorder with a very long shopping list. The colors to buy and the waiting prints are not kept in
  the history any more, only their number.

## 0.5.1 – Spools in the AMS

- **Fixed:** on the storage card, spools in the AMS whose slot was given free no longer count as *Without a slot*. They have a tab of
  their own, *In the AMS*. Found by @mohoel, thank you!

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
