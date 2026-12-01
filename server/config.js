'use strict';

// All environment settings in one place, parsed and defaulted once.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && String(value ?? '').trim() !== '' ? n : fallback;
};
const flag = (value) => ['1', 'true', 'yes'].includes(String(value ?? '').trim().toLowerCase());

const config = {
  env: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: num(process.env.PORT, 4100),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: num(process.env.DB_PORT, 3306),
    database: process.env.DB_NAME || 'colearn_code',
    user: process.env.DB_USER || 'colearn_code',
    password: process.env.DB_PASSWORD || '',
  },
  session: {
    secret: process.env.SESSION_SECRET || '',
    hours: num(process.env.SESSION_HOURS, 12),
    cookieSecure: flag(process.env.COOKIE_SECURE),
  },
  trustProxy: flag(process.env.TRUST_PROXY),
  clientOrigins: String(process.env.CLIENT_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  maxUploadBytes: num(process.env.MAX_UPLOAD_MB, 50) * 1024 * 1024,
  ai: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
    model: process.env.AI_MODEL || 'claude-opus-5-5',
    // low | medium | high | xhigh | max: how hard the model thinks per question.
    effort: process.env.AI_EFFORT || 'medium',
  },
};

module.exports = config;
