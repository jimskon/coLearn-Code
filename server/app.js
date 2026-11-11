'use strict';

// Builds the Express app: middleware, one router per module, the built client
// in production, and the error handler. No business logic lives here.
const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

const config = require('./config');
const db = require('./db');
const { loadUser } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errors');

const MODULES = [
  ['/api/auth', require('./auth/routes')],
  ['/api/users', require('./users/routes')],
  ['/api/studies', require('./studies/routes')],
  ['/api/codebooks', require('./codebooks/routes')],
  ['/api/datasets', require('./datasets/routes')],
  ['/api/units', require('./units/routes')],
  ['/api/codings', require('./codings/routes')],
  ['/api/exports', require('./exports/routes')],
];

// Development only: the Vite dev server runs on another origin.
function devCors(req, res, next) {
  const origin = req.headers.origin;
  if (origin && config.clientOrigins.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Credentials', 'true');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  return next();
}

function createApp({ sessionStore } = {}) {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', 1);
  app.disable('x-powered-by');

  if (!config.isProduction) app.use(devCors);
  app.use(express.json({ limit: '2mb' }));

  app.use(session({
    name: 'colearn_code.sid',
    secret: config.session.secret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    store: sessionStore || new MySQLStore({ createDatabaseTable: true }, db.pool),
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.session.cookieSecure,
      maxAge: config.session.hours * 60 * 60 * 1000,
    },
  }));
  app.use(loadUser);

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  for (const [mount, router] of MODULES) app.use(mount, router);
  app.use('/api', notFound);

  // Production: serve the built client, with client-side routing.
  const dist = path.join(__dirname, '..', 'client', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
