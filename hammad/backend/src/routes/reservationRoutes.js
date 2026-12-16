import express from 'express';
import {
  checkAvailability,
  getAllReservations,
  getReservationById,
  createReservation,
  confirmReservation,
  cancelReservation,
  resendReservationEmail,
  publicLookupReservation
} from '../controllers/reservationController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.post('/public-lookup', publicLookupReservation);
router.get('/availability', authenticate, checkAvailability);
router.get('/', authenticate, getAllReservations);
router.get('/:id', authenticate, getReservationById);
router.post('/', authenticate, createReservation);
router.post('/:id/resend-email', authenticate, resendReservationEmail);
router.put('/:id/confirm', authenticate, confirmReservation);
router.put('/:id/cancel', authenticate, cancelReservation);

export default router;
