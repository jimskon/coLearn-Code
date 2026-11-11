'use strict';

// Entry point: load settings, build the app, listen.
const config = require('./config');
const { createApp } = require('./app');

if (!config.session.secret || config.session.secret.startsWith('replace')) {
  console.error('SESSION_SECRET is not set in server/.env');
  process.exit(1);
}

const app = createApp();
app.listen(config.port, () => {
  console.log(`coLearn-Code listening on port ${config.port} (${config.env})`);
});
