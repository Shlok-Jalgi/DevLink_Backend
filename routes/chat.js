const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Message = require('../models/Message');

// @route   GET /api/chat/:room
// @desc    Get chat history for a room
// @access  Private
router.get('/:room', auth, async (req, res) => {
  try {
    const messages = await Message.find({ roomId: req.params.room })
      .populate('senderId', ['name', 'avatar'])
      .sort({ timestamp: 1 });
      
    res.json(messages);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
