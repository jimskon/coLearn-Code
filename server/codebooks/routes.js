'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/httpError');
const controller = require('./controller');

const router = express.Router();
router.use(requireAuth);

router.get('/study/:studyId', asyncHandler(controller.listForStudy));
router.post('/study/:studyId', asyncHandler(controller.create));
router.get('/:id', asyncHandler(controller.get));
router.post('/:id/versions', asyncHandler(controller.newDraft));

router.get('/versions/:versionId', asyncHandler(controller.getVersion));
router.put('/versions/:versionId/codes', asyncHandler(controller.saveCodes));
router.post('/versions/:versionId/publish', asyncHandler(controller.publish));
router.delete('/versions/:versionId', asyncHandler(controller.deleteDraft));

module.exports = router;
