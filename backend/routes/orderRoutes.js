const express = require('express');
const router = express.Router();
const fs = require('fs');

// Middlewares
const auth = require('../middlewares/auth');
const upload = require('../middlewares/multer');

// Controllers
const orderController = require('../controllers/orderController');
const fileController = require('../controllers/fileController');

// Cloudinary & models
const cloudinary = require('../utils/cloudinary');
const PrintOrder = require('../models/PrintOrder');

// Utils
const { scanFileWithVirusTotal } = require('../utils/virusScan');

// ===== Routes =====

// 1️⃣ Upload file with virus scan
router.post('/upload', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    const safe = await scanFileWithVirusTotal(req.file.path);
    if (!safe) { fs.unlinkSync(req.file.path); return res.status(400).json({ message: 'File is malicious.' }); }

    const result = await cloudinary.uploader.upload(req.file.path, { resource_type: 'auto' });
    fs.unlinkSync(req.file.path);
    res.status(200).json({ fileUrl: result.secure_url });
  } catch (err) { res.status(500).json({ message: 'Upload failed', error: err.message }); }
});

// 2️⃣ Optimize & AI upload
router.post('/optimize-upload', auth, upload.single('file'), fileController.processPdfAndUpload);

// 3️⃣ Create print order
router.post('/create', auth, async (req, res) => {
  try {
    const { fileUrl, summary, qualityFeedback, tags, validationFeedback } = req.body;
    if (!fileUrl) return res.status(400).json({ message: 'fileUrl is required' });

    const order = new PrintOrder({
      userId: req.user.id,
      fileUrl,
      summary: summary || '',
      qualityFeedback: qualityFeedback || '',
      tags: tags || [],
      validationFeedback: validationFeedback || '',
    });
    await order.save();
    res.status(201).json({ message: 'Order submitted', order });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// 4️⃣ Get user orders
router.get('/my-orders', auth, async (req, res) => {
  try { const orders = await PrintOrder.find({ userId: req.user.id }); res.json(orders); }
  catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// 5️⃣ Admin: get all orders
router.get('/all', auth, async (req, res) => {
  if (req.user.email !== process.env.ADMIN_EMAIL) return res.status(403).json({ message: 'Forbidden' });
  try { const orders = await PrintOrder.find().populate('userId', 'name email'); res.json(orders); }
  catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// 6️⃣ Admin: update order status
router.put('/update/:id', auth, async (req, res) => {
  if (req.user.email !== process.env.ADMIN_EMAIL) return res.status(403).json({ message: 'Forbidden' });
  try { await PrintOrder.findByIdAndUpdate(req.params.id, { status: req.body.status }); res.json({ message: 'Status updated' }); }
  catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// ===== AI Routes =====
router.post('/extract-summarize', auth, upload.single('file'), orderController.extractAndSummarize);
router.post('/quality-suggestions', auth, upload.single('file'), orderController.qualitySuggestions);
router.post('/auto-tag', auth, upload.single('file'), orderController.autoTagDocument);
router.post('/content-validation', auth, upload.single('file'), orderController.validateContent);
router.get('/recommendations', auth, orderController.getRecommendations);

module.exports = router;
