# PixxelSpool for Home Assistant

This integration brings [PixxelSpool](https://github.com/pixxelhoff/PixxelSpool) into Home Assistant as devices and entities.
It works with every PixxelSpool: the Home Assistant app, a Raspberry Pi or Docker.

> Early test version. Entities will still change.

## What you get

- **PixxelSpool:** the number of prints in the print queue
- **Each printer:** status, progress, time left, the next print from the queue
- **Each printer:** a button **Start next print**. Pressing it says the build plate is empty: put it on a wireless button or into an automation.

## Install

1. In HACS: ⋮ › Custom repositories › add this repository as *Integration*.
2. Install **PixxelSpool** and restart Home Assistant.
3. Settings › Devices & services › Add integration › **PixxelSpool**, enter its address (e.g. `http://homeassistant.local:8000`)
   and the app password if you set one.
