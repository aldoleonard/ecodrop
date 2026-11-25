import { NextFunction, Request, Response } from 'express';
import {
  createWasteCategory,
  deleteWasteCategory,
  listWasteCategories,
  updateWasteCategory,
} from '../services/wasteCategory.service';
import { sendSuccess } from '../utils/apiResponse';

export async function getWasteCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const activeOnly = req.query.activeOnly as unknown as boolean | undefined;
    const data = await listWasteCategories(activeOnly);
    sendSuccess(res, {
      message: 'Daftar kategori limbah berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function postWasteCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const created = await createWasteCategory(req.body);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Kategori limbah berhasil ditambahkan',
      data: created,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchWasteCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const updated = await updateWasteCategory(String(req.params.id), req.body);
    sendSuccess(res, {
      message: 'Kategori limbah berhasil diperbarui',
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function removeWasteCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await deleteWasteCategory(String(req.params.id));
    sendSuccess(res, {
      message: 'Kategori limbah berhasil dihapus',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}
