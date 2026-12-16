import express from 'express';
import {
  getTasks,
  createTask,
  updateTask
} from '../controllers/housekeepingController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.get('/tasks', authenticate, getTasks);
router.post('/tasks', authenticate, createTask);
router.put('/tasks/:id', authenticate, updateTask);

export default router;
