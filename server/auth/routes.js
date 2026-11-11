'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/httpError');
const controller = require('./controller');

const router = express.Router();

// Slow down password guessing: 10 failed attempts per 15 minutes per address.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again in a few minutes.' },
});

router.post('/login', loginLimiter, asyncHandler(controller.login));
router.post('/logout', asyncHandler(controller.logout));
router.get('/me', asyncHandler(controller.me));
router.post('/password', requireAuth, asyncHandler(controller.changePassword));

module.exports = router;
