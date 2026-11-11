'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/httpError');
const controller = require('./controller');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(controller.list));
router.post('/', asyncHandler(controller.create));
router.get('/:id', asyncHandler(controller.get));
router.patch('/:id', asyncHandler(controller.update));

router.get('/:id/members', asyncHandler(controller.listMembers));
router.put('/:id/members/:userId', asyncHandler(controller.setMember));
router.delete('/:id/members/:userId', asyncHandler(controller.removeMember));

module.exports = router;
