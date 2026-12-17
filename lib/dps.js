'use strict';

/**
 * Tuya datapoint (DP) map for the Inkbird ITC-308-WIFI.
 *
 * This mapping was assembled from community reverse-engineering work
 * (adrycapy/local-tuya-integration-for-ITC-308-wifi- and the ESPHome device
 * database). A few DPs are reported inconsistently between sources; where that
 * is the case it is noted below. The values that matter most for day-to-day use
 * (current temperature, setpoint and the heating/cooling output state) are
 * consistent across sources and are the ones we rely on.
 *
 * Most numeric values use a 0.1 scale: a raw value of 251 means 25.1 degrees.
 */
const DP = {
  FAULT: 12, // value, 0 = normal, otherwise an error code
  TEMP_UNIT: 101, // enum: "C" | "F"
  CALIBRATION: 102, // value, scale 0.1, range -15.0 .. 15.0
  TEMP_CURRENT_C: 104, // value, scale 0.1 (current temperature in Celsius)
  TEMP_SET: 106, // value, scale 0.1, setpoint
  COOLING_DELAY: 108, // value, integer minutes 0..10 (compressor/cooling delay, PT)
  HIGH_ALARM: 109, // value, scale 0.1 (high temperature alarm threshold)
  LOW_ALARM: 110, // value, scale 0.1 (low temperature alarm threshold)
  HEATING_OUTPUT: 111, // bool, true = heating relay energised
  COOLING_OUTPUT: 112, // bool, true = cooling relay energised
  OUTPUT_ACTIVE: 113, // bool, alarm / output active status
  RELAY_STATE: 115, // enum-like int: 1 = cooling, 2 = off/idle, 3 = heating
  TEMP_CURRENT_F: 116, // value, scale 0.1 (current temperature in Fahrenheit)
  HEATING_DIFF: 117, // value, scale 0.1, range 0.0..30.0 (heating differential, HD)
  COOLING_DIFF: 118, // value, scale 0.1, range 0.0..30.0 (cooling differential, CD)
};

const SCALE = 10; // raw -> real: raw / 10

/** Convert a raw Tuya value (tenths) to a real number. */
function fromRaw(raw) {
  if (raw === null || raw === undefined) return null;
  return Number(raw) / SCALE;
}

/** Convert a real number to the raw Tuya value (tenths, rounded). */
function toRaw(value) {
  return Math.round(Number(value) * SCALE);
}

/**
 * Derive a normalised output state ('heating' | 'cooling' | 'idle') from a
 * raw dps object. Prefers DP 115 (relay state) and falls back to the
 * individual heating/cooling booleans (111/112) when 115 is absent.
 */
function outputStateFromDps(dps) {
  if (dps[DP.RELAY_STATE] !== undefined) {
    switch (Number(dps[DP.RELAY_STATE])) {
      case 1: return 'cooling';
      case 3: return 'heating';
      case 2:
      default: return 'idle';
    }
  }
  if (dps[DP.HEATING_OUTPUT] === true) return 'heating';
  if (dps[DP.COOLING_OUTPUT] === true) return 'cooling';
  if (dps[DP.HEATING_OUTPUT] === false || dps[DP.COOLING_OUTPUT] === false) return 'idle';
  return null;
}

module.exports = {
  DP, SCALE, fromRaw, toRaw, outputStateFromDps,
};
