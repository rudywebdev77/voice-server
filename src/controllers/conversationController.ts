import type { NextFunction, Request, Response } from 'express';
import {
  appendConversationMessages,
  deleteConversationById,
  getConversationById,
  listConversations,
} from '../services/conversationService.js';
import { AppError } from '../utils/AppError.js';
import { appendMessagesBodySchema } from '../validators/requestValidators.js';

export async function getConversationsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const conversations = await listConversations();
    res.status(200).json({
      success: true,
      data: conversations,
    });
  } catch (err) {
    next(err);
  }
}

export async function getConversationByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    const conversation = await getConversationById(id);
    if (!conversation) {
      throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
    }
    res.status(200).json({
      success: true,
      data: conversation,
    });
  } catch (err) {
    next(err);
  }
}

export async function appendConversationMessagesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    const body = appendMessagesBodySchema.parse(req.body ?? {});
    const updated = await appendConversationMessages(id, body.messages, body.status);
    if (!updated) {
      throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
    }
    res.status(200).json({
      success: true,
      data: { updated: true },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    const deleted = await deleteConversationById(id);
    if (!deleted) {
      throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
    }
    res.status(200).json({
      success: true,
      data: { deleted: true },
    });
  } catch (err) {
    next(err);
  }
}
