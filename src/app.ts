import express from 'express';
import cors from 'cors';
import helmetPkg from 'helmet';
import rateLimitPkg from 'express-rate-limit';

const helmet = (
  typeof helmetPkg === 'function'
    ? helmetPkg
    : (helmetPkg as unknown as { default: (...args: any[]) => express.RequestHandler }).default
) as (...args: any[]) => express.RequestHandler;

const rateLimit = (
  typeof rateLimitPkg === 'function'
    ? rateLimitPkg
    : (rateLimitPkg as unknown as { default: (...args: any[]) => express.RequestHandler }).default
) as (...args: any[]) => express.RequestHandler;
import { env } from './config/env.js';
import { connectDatabase, isDatabaseConnected } from './config/database.js';
import { errorHandler } from './middleware/errorHandler.js';
import liveRoutes from './routes/liveRoutes.js';
import medicineRoutes from './routes/medicineRoutes.js';
import interactionRoutes from './routes/interactionRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = Array.from(
    new Set([
      ...env.CLIENT_URL.split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean),
      'https://voice-agent-opal-eta.vercel.app',
      'http://localhost:5173',
    ]),
  );

  const corsOptions: cors.CorsOptions = {
    origin(origin, callback) {
      const normalized = origin?.replace(/\/+$/, '');
      if (!normalized || allowedOrigins.includes(normalized) || env.NODE_ENV === 'test') {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));
  app.use(helmet());

  app.use(express.json({ limit: '256kb' }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please wait a few minutes and try again.',
      },
    },
  });

  app.use('/api', apiLimiter);

  // Ensure MongoDB is connected on serverless cold starts (e.g., Vercel)
  app.use(async (_req, _res, next) => {
    if (!isDatabaseConnected() && env.MONGODB_URI) {
      await connectDatabase();
    }
    next();
  });

  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'MediVoice AI Backend',
      health: '/api/health',
    });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        service: 'MediVoice AI Backend',
        status: 'ok',
        database: isDatabaseConnected() ? 'connected' : 'verified-fallback',
        geminiConfigured: Boolean(env.GEMINI_API_KEY),
        liveModel: 'gemini-live-1',
        apiVersion: 'v1beta',
      },
    });
  });

  app.use('/api/live', liveRoutes);
  app.use('/api/medicines', medicineRoutes);
  app.use('/api/interactions', interactionRoutes);
  app.use('/api/conversations', conversationRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Requested API endpoint does not exist.',
      },
    });
  });

  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
