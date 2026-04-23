const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Question = require('../models/Question');

// @route   POST api/questions
// @desc    Create a question
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, tags } = req.body;

    const newQuestion = new Question({
      title,
      description,
      tags: Array.isArray(tags) ? tags : (tags ? tags.split(',').map(tag => tag.trim()) : []),
      userId: req.user.id
    });

    const question = await newQuestion.save();
    res.json(question);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/questions
// @desc    Get all questions (Latest)
// @access  Public
router.get('/', async (req, res) => {
  try {
    const questions = await Question.find()
      .populate('userId', ['name', 'reputation'])
      .sort({ createdAt: -1 });
    res.json(questions);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/questions/search/similar
// @desc    Smart Search: Check if similar question exists
// @access  Public
router.get('/search/similar', async (req, res) => {
  try {
    const query = req.query.q;
    if (!query) return res.json([]);

    const questions = await Question.find({
      title: { $regex: query, $options: 'i' }
    }).limit(5);

    res.json(questions);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   GET api/questions/:id
// @desc    Get question by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const question = await Question.findById(req.params.id)
      .populate('userId', ['name', 'reputation'])
      .populate({
        path: 'answers',
        populate: { path: 'userId', select: 'name reputation' }
      });

    if (!question) {
      return res.status(404).json({ msg: 'Question not found' });
    }

    res.json(question);
  } catch (err) {
    console.error(err.message);
    if (err.kind === 'ObjectId') {
      return res.status(404).json({ msg: 'Question not found' });
    }
    res.status(500).send('Server Error');
  }
});

module.exports = router;
