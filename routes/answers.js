const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Answer = require('../models/Answer');
const Question = require('../models/Question');
const User = require('../models/User');

// @route   POST api/answers
// @desc    Add an answer to a question
// @access  Private
router.post('/', auth, async (req, res) => {
  try {
    const { questionId, content } = req.body;

    const question = await Question.findById(questionId);
    if (!question) {
      return res.status(404).json({ msg: 'Question not found' });
    }

    const newAnswer = new Answer({
      questionId,
      userId: req.user.id,
      content
    });

    const answer = await newAnswer.save();

    question.answers.push(answer.id);
    await question.save();

    // Give reputation to answerer
    await User.findByIdAndUpdate(req.user.id, { $inc: { reputation: 2 } });

    res.json(answer);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST api/answers/:id/vote
// @desc    Upvote/Downvote an answer
// @access  Private
router.post('/:id/vote', auth, async (req, res) => {
  try {
    const { type } = req.body; // 'upvote' or 'downvote'
    const answer = await Answer.findById(req.params.id);

    if (!answer) {
      return res.status(404).json({ msg: 'Answer not found' });
    }

    if (type === 'upvote') {
      answer.votes += 1;
      await User.findByIdAndUpdate(answer.userId, { $inc: { reputation: 1 } });
    } else if (type === 'downvote') {
      answer.votes -= 1;
      await User.findByIdAndUpdate(answer.userId, { $inc: { reputation: -1 } });
    }

    await answer.save();
    res.json(answer);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
