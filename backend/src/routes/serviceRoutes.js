import express from 'express';
import {
  getServices,
  createService,
  updateService,
  placeOrder,
  updateOrderStatus,
  getServiceQueue
} from '../controllers/serviceController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', authenticate, getServices);
router.post('/', authenticate, requireRole('Admin', 'Manager'), createService);
router.put('/:id', authenticate, requireRole('Admin', 'Manager'), updateService);
router.get('/queue', authenticate, getServiceQueue);
router.post('/orders', authenticate, placeOrder);
router.put('/orders/:id/status', authenticate, updateOrderStatus);

export default router;
