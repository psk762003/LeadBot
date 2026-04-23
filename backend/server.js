require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const { initDB } = require('./db/database');
const { initQueue } = require('./queue/jobQueue');
const searchRoutes = require('./routes/search');
const leadsRoutes = require('./routes/leads');
const statsRoutes = require('./routes/stats');
const logger = require('./utils/logger');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());

// Attach socket.io to app for use in routes
app.set('io', io);

// Routes
app.use('/api/search', searchRoutes);
app.use('/api/leads', leadsRoutes);
app.use('/api/stats', statsRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));

// Socket.io connection
io.on('connection', (socket) => {
  logger.info(`Client connected: ${socket.id}`);
  socket.on('disconnect', () => logger.info(`Client disconnected: ${socket.id}`));
});

const PORT = process.env.PORT || 5000;

async function bootstrap() {
  await initDB();
  await initQueue(io);
  server.listen(PORT, () => {
    logger.info(`LeadBot server running on port ${PORT}`);
  });
}

bootstrap().catch(err => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});
