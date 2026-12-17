'use strict';

const Homey = require('homey');
const TuyAPI = require('tuyapi');

const CONNECT_TEST_TIMEOUT_MS = 12000;

class ITC308Driver extends Homey.Driver {

  async onInit() {
    this._outputChangedTrigger = this.homey.flow.getDeviceTriggerCard('output_changed');
    this._outputChangedTrigger.registerRunListener((args, state) => args.state === state.state);

    const outputIsCondition = this.homey.flow.getConditionCard('output_is');
    outputIsCondition.registerRunListener((args) => args.device.getCapabilityValue('itc_output_state') === args.state);

    const setTargetAction = this.homey.flow.getActionCard('set_target_temperature');
    setTargetAction.registerRunListener((args) => args.device.setCapabilityValue('target_temperature', args.temperature)
      .then(() => args.device._setTargetTemperature(args.temperature)));

    this.log('ITC-308 driver initialised');
  }

  triggerOutputChanged(device, tokens, state) {
    return this._outputChangedTrigger.trigger(device, tokens, state);
  }

  onPair(session) {
    const pending = {};

    // The custom "start" view emits this; it tests the connection and, on
    // success, stores the details for list_devices to return.
    session.setHandler('save', async (data) => {
      if (!data.device_id || !data.local_key || !data.ip) {
        throw new Error('Device ID, Local Key and IP address are required');
      }

      const tuya = new TuyAPI({
        id: data.device_id,
        key: data.local_key,
        ip: data.ip,
        version: '3.3',
        issueGetOnConnect: true,
      });

      await this._withTimeout(
        tuya.connect(),
        CONNECT_TEST_TIMEOUT_MS,
        'Connection test timed out — check the IP address, Local Key and that the device is on and reachable from Homey.',
      );

      try {
        tuya.disconnect();
      } catch (err) {
        this.error('Disconnect after test failed:', err.message);
      }

      Object.assign(pending, data);
      return true;
    });

    session.setHandler('list_devices', async () => {
      if (!pending.device_id) return [];
      return [{
        name: pending.name || 'Inkbird ITC-308',
        data: { id: pending.device_id },
        settings: {
          ip: pending.ip,
          local_key: pending.local_key,
        },
      }];
    });
  }

  _withTimeout(promise, ms, message) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = this.homey.setTimeout(() => reject(new Error(message)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => this.homey.clearTimeout(timer));
  }

}

module.exports = ITC308Driver;
