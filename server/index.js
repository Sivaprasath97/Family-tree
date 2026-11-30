import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import treeRoutes from './routes/trees.js';
import peopleRoutes from './routes/people.js';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/trees', treeRoutes);
app.use('/api/people', peopleRoutes);

// Express 5 forwards async route errors here automatically.
app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.name === 'CastError' || err.name === 'ValidationError' ? 400 : 500;
  res.status(status).json({ message: err.message });
});

const { PORT = 5000, MONGO_URI = 'mongodb://127.0.0.1:27017/familytree' } = process.env;

mongoose
  .connect(MONGO_URI)
  .then(() => {
    // never print the password
    console.log(`MongoDB connected: ${MONGO_URI.replace(/\/\/([^:/]+):[^@]+@/, '//$1:****@')}`);
    app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
