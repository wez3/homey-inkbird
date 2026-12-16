# Inkbird ITC-308 WiFi — Homey app

Local (LAN) control of the **Inkbird ITC-308-WIFI** temperature controller from
[Homey](https://homey.app), via the Tuya local protocol. No cloud, no polling of
an external server — Homey talks to the device directly on your network.

> Only the **ITC-308-WIFI** model is supported. The plain ITC-308 (display only)
> has no network connectivity and cannot be integrated.

## Features

| Capability | Source | Notes |
|---|---|---|
| `measure_temperature` | DP 104 | Current temperature (°C) |
| `target_temperature`  | DP 106 | Setpoint, read/write, −50…99.9 °C, step 0.1 |
| `itc_output_state`     | DP 115 (fallback 111/112) | `heating` / `cooling` / `idle` |
| `alarm_generic`        | DP 12 | Device fault code ≠ 0 |

Device **settings**: temperature calibration (DP 102), high/low temperature
alarm thresholds (DP 109/110), on-device display unit (DP 101), and the
connection parameters (IP, Local Key, protocol version).

**Flow cards**
- *Trigger* — The output changed (to heating/cooling/idle)
- *Condition* — Output is / is not …
- *Action* — Set the target temperature

## Getting the Device ID and Local Key

The ITC-308-WIFI is a Tuya device, so pairing needs its Tuya **Device ID** and
**Local Key**. The usual route:

1. Pair the controller in the **Inkbird** or **Tuya Smart / Smart Life** app.
2. Create a (free) [Tuya IoT Platform](https://iot.tuya.com/) account and link
   your app account under *Cloud → Development → Link Tuya App Account*.
3. Read the Device ID and Local Key from the device page (or use a tool such as
   `tuya-cli wizard` / `tinytuya`).
4. In Homey: *Add device → Inkbird ITC-308 WiFi → ITC-308 WiFi*, enter the
   Device ID, Local Key, optional fixed IP and the protocol version (usually
   `3.3`; newer firmware may need `3.4`/`3.5`).

A fixed IP (DHCP reservation in your router) is recommended for reliability; if
left blank the app discovers the device by its ID on the LAN.

## Development

```bash
npm install
npm test            # unit tests for the datapoint scaling/mapping
npm run images      # regenerate the store PNGs from the SVG
homey app validate  # validate against the Homey SDK3 schema
homey app run        # run on a Homey on your LAN (requires `homey login`)
```

### Datapoint mapping

The DP map in [`lib/dps.js`](lib/dps.js) was assembled from community
reverse-engineering work. The core DPs (104 current, 106 setpoint, 115 output
state) are consistent across sources; a few secondary DPs are reported
inconsistently and are documented inline. If your firmware differs, adjust
`lib/dps.js`.

## Credits

- Tuya local protocol: [`tuyapi`](https://github.com/codetheweb/tuyapi)
- DP reverse engineering: the Home Assistant / ESPHome / Local Tuya community.

## License

MIT
