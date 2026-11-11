// PM2 process file: pm2 startOrReload deploy/ecosystem.config.cjs
const path = require('path');

module.exports = {
  apps: [
    {
      name: 'colearn-code',
      cwd: path.join(__dirname, '..', 'server'),
      script: 'index.js',
      // PORT and everything else come from server/.env.
      env: { NODE_ENV: 'production' },
      max_memory_restart: '512M',
      time: true,
    },
  ],
};
