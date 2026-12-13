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

- **PixxelSpool:** the number of prints in the print queue
- **Each printer:** status, progress, time left, the next print from the queue
- **Each printer:** a button **Start next print**. Pressing it says the build plate is empty: put it on a wireless button or into an automation.

## Install

1. In HACS: ⋮ › Custom repositories › add this repository as *Integration*.
2. Install **PixxelSpool** and restart Home Assistant.
3. Settings › Devices & services › Add integration › **PixxelSpool**, enter the address of your PixxelSpool server
   (e.g. `http://homeassistant.local:8000` for the app) and its app password if you set one.
