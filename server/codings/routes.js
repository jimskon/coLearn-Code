'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/httpError');
const controller = require('./controller');

const router = express.Router();
router.use(requireAuth);

// The signed-in coder's own coding of a unit (coders never see others' codes here).
router.get('/ai', controller.aiStatus);
router.get('/unit/:unitId', asyncHandler(controller.getMine));
router.post('/unit/:unitId/suggest', asyncHandler(controller.suggest));
router.put('/unit/:unitId', asyncHandler(controller.saveMine));

module.exports = router;
