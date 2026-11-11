'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/httpError');
const controller = require('./controller');

const router = express.Router();
router.use(requireAuth);

router.get('/dataset/:datasetId/codings.csv', asyncHandler(controller.codingsCsv));

module.exports = router;
