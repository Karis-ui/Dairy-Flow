import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/auth.js';
import auth from './auth.routes.js';
import users from './users.routes.js';
import admin from './admin.routes.js';
import data from './data.routes.js';
import flow from './flow.routes.js';
import ingest from './ingest.routes.js';
import mpesa from './mpesa.routes.js'; 
import webhooks from './webhooks.routes.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok', uptime: Math.round(process.uptime()) }));
router.get('/ready', (_req, res) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({ status: up ? 'ready' : 'degraded', db: up ? 'up' : 'down' });
});

router.use('/auth', auth);
router.use('/webhooks', webhooks);
router.use(authenticate);
router.use('/users', users);
router.use('/admin', admin);
router.use('/mpesa',mpesa);
router.use(ingest);
router.use(data);
router.use(flow);

export default router;
