import { Router } from 'express';
import {
  getMedicineByIdHandler,
  getMedicinesHandler,
  searchMedicinesHandler,
} from '../controllers/medicineController.js';

const router = Router();

router.get('/', getMedicinesHandler);
router.post('/search', searchMedicinesHandler);
router.get('/:id', getMedicineByIdHandler);

export default router;
