import express from 'express';
import {
  checkIn,
  checkOut,
  getInHouseStays,
  runOverdueSweep
} from '../controllers/stayController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/in-house', authenticate, getInHouseStays);
router.post('/check-in', authenticate, checkIn);
router.post('/check-out', authenticate, checkOut);
router.post('/process-overdue', authenticate, requireRole('Admin', 'Manager', 'Receptionist'), runOverdueSweep);

export default router;
