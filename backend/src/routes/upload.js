const express = require('express');
const router = express.Router();
const uploadController = require('../controllers/uploadController');

// Handshake / Initialize
router.post('/init', uploadController.initUpload);

// Upload chunk (multipart/form-data)
router.post('/chunk', uploadController.uploadChunk);

// Manual finalization (or status check)
router.post('/finalize', uploadController.finalizeUpload);

// Status for resume
router.get('/status/:uploadId', uploadController.getUploadStatus);

// List all uploaded files
router.get('/files', uploadController.listFiles);

module.exports = router;
