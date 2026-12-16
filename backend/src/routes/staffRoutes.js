import express from 'express';
import {
  getAllStaff,
  getHeadcountByRole,
  createStaff,
  updateStaff,
  toggleStaffStatus,
  deleteStaff
} from '../controllers/staffController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', authenticate, getAllStaff);
router.get('/headcount', authenticate, getHeadcountByRole);
router.post('/', authenticate, requireRole('Admin'), createStaff);
router.put('/:id', authenticate, requireRole('Admin', 'Manager'), updateStaff);
router.put('/:id/status', authenticate, requireRole('Admin'), toggleStaffStatus);
router.delete('/:id', authenticate, requireRole('Admin'), deleteStaff);

export default router;
