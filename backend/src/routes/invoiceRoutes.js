import express from 'express';
import {
  generateInvoice,
  getInvoiceById,
  getAllInvoices,
  applyDiscount,
  getPenaltiesByReservation,
  createPenalty,
  waivePenalty
} from '../controllers/invoiceController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', authenticate, getAllInvoices);
router.get('/penalties/:reservationId', authenticate, getPenaltiesByReservation);
router.post('/penalties', authenticate, requireRole('Admin', 'Manager', 'Receptionist'), createPenalty);
router.put('/penalties/:id/waive', authenticate, requireRole('Admin', 'Manager'), waivePenalty);
router.get('/:id', authenticate, getInvoiceById);
router.post('/generate', authenticate, generateInvoice);
router.put('/:id/discount', authenticate, requireRole('Admin', 'Manager'), applyDiscount);

export default router;
