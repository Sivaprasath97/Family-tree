import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import treeRoutes from './routes/trees.js';
import peopleRoutes from './routes/people.js';

const { PORT = 5000, MONGO_URI = 'mongodb://127.0.0.1:27017/familytree' } = process.env;
const masked = MONGO_URI.replace(/\/\/([^:/]+):[^@]+@/, '//$1:****@'); // never print the password

// One shared connection, opened on first use. On Vercel each serverless
// instance reuses it across requests; a failed attempt is retried next time.
let connecting = null;
function connectDb() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connecting) {
    connecting = mongoose
      .connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 })
      .then(() => console.log(`MongoDB connected: ${masked}`))
      .catch((err) => {
        connecting = null;
        throw err;
      });
  }
  return connecting;
}

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) =>
  res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'not connected' })
);

// Make sure the database is ready before any API route runs
app.use('/api', async (_req, res, next) => {
  try {
    await connectDb();
    next();
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    res.status(503).json({ message: 'Database unavailable, please try again shortly' });
  }
});

app.use('/api/trees', treeRoutes);
app.use('/api/people', peopleRoutes);

app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found' }));

// Express 5 forwards async route errors here automatically.
app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.name === 'CastError' || err.name === 'ValidationError' ? 400 : 500;
  res.status(status).json({ message: err.message });
});

// Local development: start a normal server. On Vercel the exported app is used instead.
if (!process.env.VERCEL) {
  connectDb()
    .then(() => app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`)))
    .catch((err) => {
      console.error('MongoDB connection failed:', err.message);
      process.exit(1);
    });
}

export default app;
