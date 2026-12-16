import express from 'express';
import {
  getPublicRoomTypes,
  checkPublicAvailability,
  createPublicReservation,
  publicGuestLookup,
} from '../controllers/publicController.js';

const router = express.Router();

router.get('/rooms', getPublicRoomTypes);
router.get('/availability', checkPublicAvailability);
router.post('/reservations', createPublicReservation);
router.post('/lookup', publicGuestLookup);

export default router;
