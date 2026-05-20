const mongoose = require('mongoose');

const printOrderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  fileUrl: { type: String, required: true }, // Cloud URL (PDF/image)
  status: { type: String, default: 'Pending' },
  uploadedAt: { type: Date, default: Date.now },

  // AI-generated fields
  summary: { type: String, default: '' },           // Content Extraction & Summarization
  qualityFeedback: { type: String, default: '' },   // Document Quality & Clarity Suggestions
  tags: { type: [String], default: [] },            // Auto-Tagging / Categorization
  validationFeedback: { type: String, default: '' } // Content Validation or Plagiarism Detection
});

module.exports = mongoose.model('PrintOrder', printOrderSchema);
