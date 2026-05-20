const express = require('express');
const router = express.Router();
const upload = require('../middlewares/multer');
const fileController = require('../controllers/fileController');
const auth = require('../middlewares/auth');

// Upload & AI process PDF
router.post(
  '/processPdfAndUpload',
  auth,
  upload.single('file'),
  fileController.processPdfAndUpload
);

module.exports = router;
