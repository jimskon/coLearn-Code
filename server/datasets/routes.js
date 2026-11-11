'use strict';

const express = require('express');
const multer = require('multer');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/httpError');
const controller = require('./controller');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxUploadBytes, files: 1 } });
const router = express.Router();
router.use(requireAuth);

router.get('/formats', asyncHandler(controller.formats));
router.get('/study/:studyId', asyncHandler(controller.listForStudy));
router.post('/study/:studyId', upload.single('file'), asyncHandler(controller.importFile));
router.get('/:id', asyncHandler(controller.get));
router.delete('/:id', asyncHandler(controller.remove));

module.exports = router;
