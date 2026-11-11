'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/httpError');
const controller = require('./controller');

const router = express.Router();
router.use(requireAuth);

router.get('/dataset/:datasetId', asyncHandler(controller.listForDataset));
router.get('/:id', asyncHandler(controller.get));

module.exports = router;
