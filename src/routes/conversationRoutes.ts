import { Router } from 'express';
import {
  appendConversationMessagesHandler,
  deleteConversationHandler,
  getConversationByIdHandler,
  getConversationsHandler,
} from '../controllers/conversationController.js';

const router = Router();

router.get('/', getConversationsHandler);
router.get('/:id', getConversationByIdHandler);
router.post('/:id/messages', appendConversationMessagesHandler);
router.delete('/:id', deleteConversationHandler);

export default router;
