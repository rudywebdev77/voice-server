import { Router } from 'express';
import { checkInteractionsHandler } from '../controllers/interactionController.js';

const router = Router();

router.post('/check', checkInteractionsHandler);

export default router;
