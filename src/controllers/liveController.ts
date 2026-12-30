import type { NextFunction, Request, Response } from 'express';
import { executePharmacyTool } from '../agents/pharmacyTools.js';
import { createLiveVoiceSession } from '../services/liveSessionService.js';
import {
  createLiveSessionBodySchema,
  executeLiveToolBodySchema,
} from '../validators/requestValidators.js';

export async function createLiveSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = createLiveSessionBodySchema.parse(req.body ?? {});
    const session = await createLiveVoiceSession(body);
    res.status(201).json({
      success: true,
      data: session,
    });
  } catch (err) {
    next(err);
  }
}

export async function executeLiveToolHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = executeLiveToolBodySchema.parse(req.body ?? {});
    const result = await executePharmacyTool(body.name, body.arguments);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
