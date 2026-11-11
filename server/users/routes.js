'use strict';

const express = require('express');
const { requireAdmin, requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/httpError');
const controller = require('./controller');

const router = express.Router();

// Directory for adding study members: any signed-in user, names and emails only.
router.get('/directory', requireAuth, asyncHandler(controller.directory));

// Account management: admins only.
router.get('/', requireAdmin, asyncHandler(controller.list));
router.post('/', requireAdmin, asyncHandler(controller.create));
router.patch('/:id', requireAdmin, asyncHandler(controller.update));

module.exports = router;
