import express from 'express';
import { runIntegrityChecks, getSystemHealth } from '../controllers/integrityController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.get('/checks', authenticate, runIntegrityChecks);
router.get('/health', getSystemHealth);

export default router;
