import type { NextFunction, Request, Response } from 'express';
import { checkDrugInteractionsService } from '../services/interactionService.js';
import { checkInteractionsBodySchema } from '../validators/requestValidators.js';

export async function checkInteractionsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = checkInteractionsBodySchema.parse(req.body ?? {});
    const result = await checkDrugInteractionsService(body.medicines);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
