const express = require('express');
const { requireLogin, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { uploadCertificate } = require('../controllers/certificateController');

const router = express.Router();

// Clerks and managers upload the certificate for a centre.
router.post(
  '/:centreId/certificate',
  requireLogin,
  requireRole('clerk', 'manager'),
  upload.single('certificate'),
  uploadCertificate
);

module.exports = router;
