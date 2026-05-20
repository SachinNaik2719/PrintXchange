const fs = require('fs');
const pdfParse = require('pdf-parse');
const { OpenAI } = require('openai');
const cloudinary = require('../utils/cloudinary');
const PrintOrder = require('../models/PrintOrder');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const isMockMode = process.env.MOCK_OPENAI === 'true';

// Helper: Extract text from PDF
async function extractTextFromPdf(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const pdfData = await pdfParse(dataBuffer);
  const text = pdfData.text;
  if (!text || text.trim().length === 0) {
    throw new Error('No readable text found in PDF');
  }
  return text;
}

// ===== 1. Upload & AI Process PDF =====
exports.processPdfAndUpload = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    if (req.file.mimetype !== 'application/pdf') return res.status(400).json({ error: 'Only PDF files are supported' });

    const filePath = req.file.path;
    const extractedText = await extractTextFromPdf(filePath);

    // AI Processing
    let aiData = {};
    if (isMockMode) {
      aiData = {
        summary: "Mock summary of your PDF.",
        claritySuggestions: "Increase font size and spacing.",
        tags: ["Education", "Lecture Notes", "PDF"],
        validationFeedback: "No plagiarism detected.",
      };
    } else {
      const prompt = `
You are an AI assistant. Analyze the document and provide:
1. Summary
2. Clarity suggestions
3. 3-5 relevant tags
4. Content validation feedback

Document Content:
"""
${extractedText.substring(0, 3000)}
"""

Respond in JSON with keys: summary, claritySuggestions, tags, validationFeedback
      `;
      const openaiRes = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
      });
      try {
        aiData = JSON.parse(openaiRes.choices[0].message.content);
      } catch {
        aiData = { summary: openaiRes.choices[0].message.content, claritySuggestions: '', tags: [], validationFeedback: '' };
      }
    }

    // Upload to Cloudinary
    const uploadRes = await cloudinary.uploader.upload(filePath, { resource_type: 'raw', folder: 'printxchange_documents' });
    fs.unlinkSync(filePath);

    // Save order
    const order = new PrintOrder({
      userId: req.user.id,
      fileUrl: uploadRes.secure_url,
      originalName: req.file.originalname,
      summary: aiData.summary || '',
      qualityFeedback: aiData.claritySuggestions || '',
      tags: aiData.tags || [],
      validationFeedback: aiData.validationFeedback || '',
    });
    await order.save();

    res.status(200).json({ message: 'PDF uploaded & processed', fileUrl: uploadRes.secure_url, originalName: req.file.originalname, aiData });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to process PDF' });
  }
};

// ===== 2. Extract & Summarize =====
exports.extractAndSummarize = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const text = await extractTextFromPdf(req.file.path);
    const summaryRes = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: `Summarize the document:\n\n${text.substring(0, 4000)}` }],
    });
    const summary = summaryRes.choices[0].message.content;
    fs.unlinkSync(req.file.path);
    res.status(200).json({ summary });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to summarize' });
  }
};

// ===== 3. Quality Suggestions =====
exports.qualitySuggestions = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const text = await extractTextFromPdf(req.file.path);
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: `Provide clarity & print quality suggestions for:\n\n${text.substring(0, 4000)}` }],
    });
    const suggestions = response.choices[0].message.content;
    fs.unlinkSync(req.file.path);
    res.status(200).json({ suggestions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to generate suggestions' });
  }
};

// ===== 4. Auto-tagging =====
exports.autoTagDocument = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const text = await extractTextFromPdf(req.file.path);
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: `Generate 5 tags for this document:\n\n${text.substring(0, 4000)}` }],
    });
    const tagsRaw = response.choices[0].message.content;
    const tags = tagsRaw.split(/[\n,]+/).map(t => t.trim()).filter(t => t.length > 0);
    fs.unlinkSync(req.file.path);
    res.status(200).json({ tags });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to generate tags' });
  }
};

// ===== 5. Content Validation =====
exports.validateContent = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const text = await extractTextFromPdf(req.file.path);
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: `Check grammar, quality, plagiarism for:\n\n${text.substring(0, 4000)}` }],
    });
    const report = response.choices[0].message.content;
    fs.unlinkSync(req.file.path);
    res.status(200).json({ validationReport: report });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to validate content' });
  }
};

// ===== 6. Recommendations =====
exports.getRecommendations = async (req, res) => {
  try {
    const userId = req.user.id;
    const orders = await PrintOrder.find({ userId });
    if (!orders.length) return res.status(200).json({ recommendations: ['Lecture notes', 'Math textbooks', 'Lab manuals'] });

    const combined = orders.map(o => o.fileUrl).join('\n');
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: `Based on these URLs, recommend 5 print materials:\n${combined}` }],
    });
    const recRaw = response.choices[0].message.content;
    const recommendations = recRaw.split(/[\n,]+/).map(r => r.trim()).filter(r => r.length > 0);
    res.status(200).json({ recommendations });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Failed to get recommendations' });
  }
};
