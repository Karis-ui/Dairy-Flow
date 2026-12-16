import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import * as dash from '../services/dashboard.service.js';
import * as report from '../services/report.service.js';
import * as payment from '../services/payment.service.js';
import * as catalog from '../services/report.service.js';
import { Facility } from '../models/Facility.js';
import { Farmer } from '../models/Farmer.js';
import { User } from '../models/User.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/dashboard', async (req, res, next) => {
  try { res.json({ success: true, data: await dash.summary({ isAdmin: true }) }); }
  catch (e) { next(e); }
});

router.get('/facilities', async (_req, res, next) => {
  try { res.json({ success: true, data: await Facility.find() }); } catch (e) { next(e); }
});

router.post('/facilities', audit('create', 'Facility'), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await Facility.create(req.body) }); }
  catch (e) { next(e); }
});

router.get('/farmers', async (_req, res, next) => {
  try { res.json({ success: true, data: await Farmer.find().populate('user', 'name email') }); }
  catch (e) { next(e); }
});

router.post('/farmers', audit('create', 'Farmer'), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await Farmer.create(req.body) }); }
  catch (e) { next(e); }
});

router.get('/users', async (_req, res, next) => {
  try { res.json({ success: true, data: await User.find() }); } catch (e) { next(e); }
});

router.post('/payments/run', audit('run', 'PaymentCycle'), async (req, res, next) => {
  try { res.json({ success: true, data: await payment.runPayCycle(req.body) }); }
  catch (e) { next(e); }
});

router.post('/payments/:id/transition', async (req, res, next) => {
  try {
    const data = await payment.transitionPayment(req.params.id, req.body.status, req.user.id, req.body.mpesaRef);
    res.json({ success: true, data });
  } catch (e) { next(e); }
});

router.post('/products', audit('create', 'Product'), async (req, res, next) => {
  try { res.status(201).json({ success: true, data: await catalog.createProduct(req.body) }); }
  catch (e) { next(e); }
});

router.get('/reports/collections', async (req, res, next) => {
  try {
    const csv = await report.collectionsReport(req.query);
    res.setHeader('Content-Type', 'text/csv');
    res.send(csv);
  } catch (e) { next(e); }
});

router.get('/reports/payments', async (req, res, next) => {
  try {
    const csv = await report.paymentsReport(req.query);
    res.setHeader('Content-Type', 'text/csv');
    res.send(csv);
  } catch (e) { next(e); }
});

export default router;