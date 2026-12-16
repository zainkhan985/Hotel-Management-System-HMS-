import express from 'express';
import {
  processPayment,
  processRefund,
  getPaymentsByReservation
} from '../controllers/paymentController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.post('/', authenticate, processPayment);
router.post('/refund', authenticate, requireRole('Admin', 'Manager'), processRefund);
router.get('/reservation/:reservationId', authenticate, getPaymentsByReservation);

export default router;
