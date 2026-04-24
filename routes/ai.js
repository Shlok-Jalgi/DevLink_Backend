const express = require('express');
const router = express.Router();
const Question = require('../models/Question');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// @route   POST api/ai/ask
// @desc    Ask AI a coding question
// @access  Public
router.post('/ask', async (req, res) => {
  try {
    const { question } = req.body;

    // 1. Check if similar question exists
    const similarQuestions = await Question.find({
      title: { $regex: question, $options: 'i' }
    }).limit(1);

    if (similarQuestions.length > 0) {
      return res.json({
        type: 'existing_db',
        question: similarQuestions[0],
        message: 'Found a similar question in the database!'
      });
    }

    // 2. Real AI call
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ msg: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(question);
    const response = result.response.text();

    res.json({
      type: 'ai_generated',
      answer: response
    });

  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
