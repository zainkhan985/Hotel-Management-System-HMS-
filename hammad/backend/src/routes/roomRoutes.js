import express from 'express';
import {
  getAllRooms,
  getRoomTypes,
  getAmenities,
  updateRoomStatus,
  createRoom
} from '../controllers/roomController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', authenticate, getAllRooms);
router.get('/types', authenticate, getRoomTypes);
router.get('/amenities', authenticate, getAmenities);
router.put('/:id/status', authenticate, updateRoomStatus);
router.post('/', authenticate, requireRole('Admin', 'Manager'), createRoom);

export default router;
