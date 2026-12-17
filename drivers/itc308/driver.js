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
    let formData = null;

    session.setHandler('test_connection', async (data) => {
      // data: { name, ip, device_id, local_key, protocol_version }
      if (!data.device_id || !data.local_key) {
        throw new Error('Device ID and Local Key are required');
      }

      const tuya = new TuyAPI({
        id: data.device_id,
        key: data.local_key,
        ip: data.ip || undefined,
        version: data.protocol_version || '3.3',
        issueGetOnConnect: true,
      });

      await this._withTimeout((async () => {
        if (!data.ip) {
          try {
            await tuya.find();
          } catch (err) {
            throw new Error('Could not auto-discover the device. Enter its IP address manually '
              + '(check your router) — automatic discovery only works when Homey is on the same '
              + 'subnet as the device.');
          }
        }
        await tuya.connect();
      })(), CONNECT_TEST_TIMEOUT_MS, 'Connection test timed out');

      try {
        tuya.disconnect();
      } catch (err) {
        this.error('Disconnect after test failed:', err.message);
      }

      formData = data;
      return true;
    });

    session.setHandler('list_devices', async () => {
      if (!formData) return [];
      return [{
        name: formData.name || 'Inkbird ITC-308',
        data: { id: formData.device_id },
        settings: {
          ip: formData.ip || '',
          local_key: formData.local_key,
          protocol_version: formData.protocol_version || '3.3',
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
