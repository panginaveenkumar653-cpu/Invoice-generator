require('dotenv').config();

if (process.env.NODE_ENV !== 'production') {
  if (!process.env.MONGODB_URI) process.env.STORAGE_MODE = 'local-json';
  if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'local-development-only-change-me';
}

const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const clientRoutes = require('./routes/clientRoutes');
const invoiceRoutes = require('./routes/invoiceRoutes');
const connectDB = require('./config/db');

const app = express();

const normalizeOrigin = (origin) => origin.trim().replace(/\/+$/, '');
const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);
const allowAllInDevelopment = process.env.NODE_ENV !== 'production' && allowedOrigins.length === 0;

const deployedFrontendOrigin = 'https://invoice-generator-frontend-ru47.onrender.com';
const localFrontendOrigin = 'http://127.0.0.1:5173';
const frontendOrigin = (process.env.FRONTEND_URL
  || (process.env.NODE_ENV === 'production' ? deployedFrontendOrigin : localFrontendOrigin))
  .trim()
  .replace(/\/+$/, '');

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowAllInDevelopment) return callback(null, true);

    const normalizedOrigin = normalizeOrigin(origin);
    if (allowedOrigins.includes(normalizedOrigin) || normalizedOrigin === frontendOrigin) {
      return callback(null, true);
    }
    const error = new Error('Origin not allowed by CORS');
    error.status = 403;
    return callback(error);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());

app.get('/', (_req, res) => res.redirect(frontendOrigin));

app.use('/api/auth', authRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/invoices', invoiceRoutes);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    storage: process.env.STORAGE_MODE === 'local-json' ? 'local-json' : 'mongodb',
  });
});

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found', path: req.originalUrl });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);

  const status = error.type === 'entity.parse.failed'
    ? 400
    : Number.isInteger(error.status) && error.status >= 400 && error.status < 500
      ? error.status
      : 500;

  if (status >= 500) console.error('Unhandled request error:', error);

  const message = status === 400
    ? 'Invalid JSON request body'
    : status === 403
      ? 'Origin not allowed by CORS'
      : status >= 500
        ? 'Internal server error'
        : error.message;

  return res.status(status).json({ message });
});

const port = process.env.PORT || 5000;
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('Server startup failed: JWT_SECRET is not set');
  process.exit(1);
}

connectDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error(`Server startup failed: ${error.message}`);
    process.exit(1);
  });
