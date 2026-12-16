import express from 'express';
import { submitFeedback, getFeedback } from '../controllers/feedbackController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.get('/', authenticate, getFeedback);
router.post('/', authenticate, submitFeedback);

export default router;
