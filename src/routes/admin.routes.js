const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { requireAdminAuth } = require('../middleware/auth');
const controller = require('../controllers/admin.controller');

const router = express.Router();

router.use(requireAdminAuth);

router.get('/employees', asyncHandler(controller.listEmployees));
router.post('/generate-token', asyncHandler(controller.generateToken));
router.get('/pings-history', asyncHandler(controller.pingsHistory));
router.get('/screenshots', asyncHandler(controller.screenshots));
router.get('/activity-summary', asyncHandler(controller.activitySummary));
router.post('/employees/:id/send-check', asyncHandler(controller.sendCheck));

module.exports = router;
