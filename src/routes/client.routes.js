const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { requireClientAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const controller = require('../controllers/client.controller');

const router = express.Router();

router.post('/register', asyncHandler(controller.register));

// requireClientAuth runs before upload so req.employeeId is available
// when multer builds the screenshot filename.
router.post(
  '/ping-response',
  requireClientAuth,
  upload.single('screenshot'),
  asyncHandler(controller.pingResponse)
);

router.post('/activity', requireClientAuth, asyncHandler(controller.logActivity));
router.post('/pending-ping/claim', requireClientAuth, asyncHandler(controller.claimPendingPing));

module.exports = router;
