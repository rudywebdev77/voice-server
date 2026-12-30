import type { NextFunction, Request, Response } from 'express';
import {
  getVerifiedCategories,
  getVerifiedMedicineById,
  listVerifiedMedicines,
  searchVerifiedMedicines,
} from '../services/medicineService.js';
import { AppError } from '../utils/AppError.js';
import {
  medicineQuerySchema,
  searchMedicineBodySchema,
} from '../validators/requestValidators.js';

export async function getMedicinesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = medicineQuerySchema.parse(req.query);
    const [medicines, categories] = await Promise.all([
      listVerifiedMedicines(query.category),
      getVerifiedCategories(),
    ]);
    res.status(200).json({
      success: true,
      data: {
        medicines,
        categories,
        total: medicines.length,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMedicineByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    const medicine = await getVerifiedMedicineById(id);
    if (!medicine) {
      throw new AppError(
        'Verified medicine record not found. Please check the medicine name or consult a pharmacist.',
        404,
        'MEDICINE_NOT_FOUND',
      );
    }
    res.status(200).json({
      success: true,
      data: medicine,
    });
  } catch (err) {
    next(err);
  }
}

export async function searchMedicinesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = searchMedicineBodySchema.parse(req.body ?? {});
    const medicines = await searchVerifiedMedicines(body.query, body.category);
    res.status(200).json({
      success: true,
      data: {
        query: body.query,
        medicines,
        total: medicines.length,
        verifiedOnly: true,
      },
    });
  } catch (err) {
    next(err);
  }
}
