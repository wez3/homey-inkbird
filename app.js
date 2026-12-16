'use strict';

const Homey = require('homey');

class InkbirdITC308App extends Homey.App {

  async onInit() {
    this.log('Inkbird ITC-308 app started');
  }

}

module.exports = InkbirdITC308App;
