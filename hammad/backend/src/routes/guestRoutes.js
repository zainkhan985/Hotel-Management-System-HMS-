import express from 'express';
import {
  getAllGuests,
  getGuestById,
  createGuest,
  updateGuest
} from '../controllers/guestController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', authenticate, getAllGuests);
router.get('/:id', authenticate, getGuestById);
router.post('/', authenticate, requireRole('Admin', 'Manager', 'Receptionist'), createGuest);
router.put('/:id', authenticate, requireRole('Admin', 'Manager', 'Receptionist'), updateGuest);

export default router;