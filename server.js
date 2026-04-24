require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const connectDB = require('./config/db');

// Connect Database
connectDB();

const app = express();
const server = http.createServer(app);

// Init Middleware
app.use(cors());
app.use(express.json({ extended: false }));

// Define Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/questions', require('./routes/questions'));
app.use('/api/answers', require('./routes/answers'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/chat', require('./routes/chat'));

// Init Socket.io
const io = new Server(server, {
  cors: {
    origin: '*', // In production, you should eventually change this to your frontend URL
    methods: ['GET', 'POST']
  }
});

require('./socket')(io);

// 1. Get the PORT from Render's environment
const PORT = process.env.PORT || 3001;

// 2. YOU MUST ADD THIS: Start the server
// Use '0.0.0.0' to ensure it accepts external connections from Render
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});

// Keep this if you want, but Render relies on the .listen() above
module.exports = app;