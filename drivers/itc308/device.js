'use strict';

const Homey = require('homey');
const TuyAPI = require('tuyapi');
const { DP, fromRaw, toRaw, outputStateFromDps } = require('../../lib/dps');

const RECONNECT_DELAY_MS = 15000;

class ITC308Device extends Homey.Device {

  async onInit() {
    const data = this.getData();
    const settings = this.getSettings();

    this._id = data.id;
    this._key = settings.local_key;
    this._ip = settings.ip || undefined;
    this._version = settings.protocol_version || '3.3';
    this._lastOutputState = null;
    this._reconnectTimer = null;
    this._destroyed = false;

    // Keep target_temperature within the device's physical range.
    try {
      await this.setCapabilityOptions('target_temperature', {
        min: -50, max: 99.9, step: 0.1, units: '°C',
      });
    } catch (err) {
      this.error('Could not set target_temperature options:', err.message);
    }

    this.registerCapabilityListener('target_temperature', (value) => this._setTargetTemperature(value));

    this._setupDevice();
    this.log(`ITC-308 "${this.getName()}" initialised (id=${this._id}, ip=${this._ip || 'auto'}, v=${this._version})`);
  }

  _setupDevice() {
    this.device = new TuyAPI({
      id: this._id,
      key: this._key,
      ip: this._ip,
      version: this._version,
      issueGetOnConnect: true,
    });

    this.device.on('connected', () => {
      this.log('Connected to device');
      this.setAvailable().catch(this.error);
    });

    this.device.on('disconnected', () => {
      this.log('Disconnected from device');
      this.setUnavailable(this.homey.__('device.disconnected') || 'Disconnected').catch(() => {});
      this._scheduleReconnect();
    });

    this.device.on('error', (err) => {
      this.error('Device error:', err && err.message ? err.message : err);
      this.setUnavailable((err && err.message) || 'Error').catch(() => {});
      this._scheduleReconnect();
    });

    this.device.on('data', (data) => this._onDps(data && data.dps));
    this.device.on('dp-refresh', (data) => this._onDps(data && data.dps));

    this._connect();
  }

  async _connect() {
    if (this._destroyed) return;
    try {
      if (!this._ip) {
        // No fixed IP: discover the device on the LAN by its id.
        await this.device.find();
      }
      await this.device.connect();
    } catch (err) {
      this.error('Connect failed:', err && err.message ? err.message : err);
      this.setUnavailable((err && err.message) || 'Connect failed').catch(() => {});
      this._scheduleReconnect();
    }
  }

  _scheduleReconnect() {
    if (this._destroyed || this._reconnectTimer) return;
    this._reconnectTimer = this.homey.setTimeout(() => {
      this._reconnectTimer = null;
      this._connect();
    }, RECONNECT_DELAY_MS);
  }

  async _onDps(dps) {
    if (!dps || typeof dps !== 'object') return;

    if (dps[DP.TEMP_CURRENT_C] !== undefined) {
      await this._safeSet('measure_temperature', fromRaw(dps[DP.TEMP_CURRENT_C]));
    }

    if (dps[DP.TEMP_SET] !== undefined) {
      await this._safeSet('target_temperature', fromRaw(dps[DP.TEMP_SET]));
    }

    const outputState = outputStateFromDps(dps);
    if (outputState !== null) {
      await this._safeSet('itc_output_state', outputState);
      if (outputState !== this._lastOutputState) {
        const previous = this._lastOutputState;
        this._lastOutputState = outputState;
        if (previous !== null) {
          this.driver.triggerOutputChanged(this, {}, { state: outputState })
            .catch((err) => this.error('Trigger failed:', err.message));
        }
      }
    }

    await this._syncSettingsFromDps(dps);
  }

  /**
   * Reflect the device's own configuration back into the Homey settings panel,
   * so what you see there matches the device. setSettings() does not trigger
   * onSettings(), so this will not loop back to the device.
   */
  async _syncSettingsFromDps(dps) {
    const current = this.getSettings();
    const next = {};

    const scaled = {
      calibration: DP.CALIBRATION,
      high_alarm: DP.HIGH_ALARM,
      low_alarm: DP.LOW_ALARM,
      heating_diff: DP.HEATING_DIFF,
      cooling_diff: DP.COOLING_DIFF,
    };
    for (const [key, dp] of Object.entries(scaled)) {
      if (dps[dp] !== undefined) {
        const val = fromRaw(dps[dp]);
        if (current[key] !== val) next[key] = val;
      }
    }

    if (dps[DP.COOLING_DELAY] !== undefined) {
      const val = Number(dps[DP.COOLING_DELAY]);
      if (current.cooling_delay !== val) next.cooling_delay = val;
    }
    if (dps[DP.TEMP_UNIT] !== undefined && current.temp_unit !== dps[DP.TEMP_UNIT]) {
      next.temp_unit = dps[DP.TEMP_UNIT];
    }

    if (Object.keys(next).length > 0) {
      try {
        await this.setSettings(next);
      } catch (err) {
        this.error('Sync settings from device failed:', err.message);
      }
    }
  }

  async _safeSet(capability, value) {
    if (value === null || value === undefined) return;
    if (!this.hasCapability(capability)) return;
    if (this.getCapabilityValue(capability) === value) return;
    try {
      await this.setCapabilityValue(capability, value);
    } catch (err) {
      this.error(`setCapabilityValue(${capability}) failed:`, err.message);
    }
  }

  async _setTargetTemperature(value) {
    if (!this.device) throw new Error('Device not ready');
    await this.device.set({ dps: DP.TEMP_SET, set: toRaw(value) });
    this.log('Setpoint written:', value);
  }

  async _writeDp(dp, rawValue) {
    if (!this.device) throw new Error('Device not ready');
    await this.device.set({ dps: dp, set: rawValue });
  }

  async onSettings({ oldSettings, newSettings, changedKeys }) {
    // Connection parameters: rebuild the connection.
    const connectionChanged = ['ip', 'local_key', 'protocol_version']
      .some((k) => changedKeys.includes(k));

    // Device parameters we can write over the wire.
    if (this.device) {
      if (changedKeys.includes('calibration')) {
        await this._writeDp(DP.CALIBRATION, toRaw(newSettings.calibration));
      }
      if (changedKeys.includes('high_alarm')) {
        await this._writeDp(DP.HIGH_ALARM, toRaw(newSettings.high_alarm));
      }
      if (changedKeys.includes('low_alarm')) {
        await this._writeDp(DP.LOW_ALARM, toRaw(newSettings.low_alarm));
      }
      if (changedKeys.includes('temp_unit')) {
        await this._writeDp(DP.TEMP_UNIT, newSettings.temp_unit);
      }
      if (changedKeys.includes('heating_diff')) {
        await this._writeDp(DP.HEATING_DIFF, toRaw(newSettings.heating_diff));
      }
      if (changedKeys.includes('cooling_diff')) {
        await this._writeDp(DP.COOLING_DIFF, toRaw(newSettings.cooling_diff));
      }
      if (changedKeys.includes('cooling_delay')) {
        // Integer minutes, no 0.1 scaling.
        await this._writeDp(DP.COOLING_DELAY, Math.round(Number(newSettings.cooling_delay)));
      }
    }

    if (connectionChanged) {
      this._ip = newSettings.ip || undefined;
      this._key = newSettings.local_key;
      this._version = newSettings.protocol_version || '3.3';
      this._teardownDevice();
      // Rebuild on the next tick so the settings save resolves first.
      this.homey.setTimeout(() => this._setupDevice(), 500);
    }
  }

  _teardownDevice() {
    if (this._reconnectTimer) {
      this.homey.clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    if (this.device) {
      try {
        this.device.removeAllListeners();
        this.device.disconnect();
      } catch (err) {
        this.error('Teardown error:', err.message);
      }
      this.device = null;
    }
  }

  async onDeleted() {
    this._destroyed = true;
    this._teardownDevice();
    this.log('ITC-308 device deleted');
  }

}

module.exports = ITC308Device;
