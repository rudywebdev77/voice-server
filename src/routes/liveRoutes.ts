import { Router } from 'express';
import {
  createLiveSessionHandler,
  executeLiveToolHandler,
} from '../controllers/liveController.js';

const router = Router();

router.post('/session', createLiveSessionHandler);
router.post('/tool', executeLiveToolHandler);

export default router;
