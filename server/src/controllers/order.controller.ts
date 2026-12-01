import { NextFunction, Request, Response } from 'express';
import { OrderMode, OrderStatus } from '@prisma/client';
import { removeUploadedFileSafe } from '../middlewares/upload.middleware';
import {
  assignOrderToCollector,
  cancelOrderByAdmin,
  cancelOrderByCollector,
  cancelOrderByUser,
  claimPickupOrder,
  createOrder,
  declineAssignedOrder,
  getCollectorReputation,
  getCommunityLeaderboard,
  getOrderDetail,
  getRecommendedCollectors,
  listAdminOrders,
  listAvailablePickupOrders,
  listCollectorOrders,
  listMyOrders,
  lookupSelfDropOffByCode,
  markOrderOnTheWay,
  rescheduleMyOrder,
  submitOrderReview,
  updateCourierOrderLocation,
  verifyAndCompleteOrder,
} from '../services/order.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/appError';
import {
  ListAdminOrdersQuery,
  ListMyOrdersQuery,
  verifyOrderPayloadSchema,
} from '../validators/order.validator';

export async function postOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await createOrder(req.user!.id, req.body);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Pesanan berhasil dibuat',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listMyOrders(req.user!.id, req.query as unknown as ListMyOrdersQuery);
    sendSuccess(res, {
      message: 'Daftar pesanan Anda berhasil dimuat',
      data: result.items,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function getOrderById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await getOrderDetail(String(req.params.id), {
      id: req.user!.id,
      role: req.user!.role,
    });
    sendSuccess(res, {
      message: 'Detail pesanan berhasil dimuat',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchCancelMyOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await cancelOrderByUser(String(req.params.id), req.user!.id);
    sendSuccess(res, {
      message: 'Pesanan berhasil dibatalkan',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listAdminOrders(req.query as unknown as ListAdminOrdersQuery);
    sendSuccess(res, {
      message: 'Daftar seluruh pesanan berhasil dimuat',
      data: result.items,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function getOrderRecommendations(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const recommendations = await getRecommendedCollectors(String(req.params.id));
    sendSuccess(res, {
      message: 'Rekomendasi kurir berhasil dihitung',
      data: recommendations,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchAssignOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await assignOrderToCollector(String(req.params.id), req.user!.id, req.body);
    sendSuccess(res, {
      message: 'Kurir berhasil ditugaskan ke pesanan',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchAdminCancelOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await cancelOrderByAdmin(String(req.params.id), req.user!.id, req.body.reason);
    sendSuccess(res, {
      message: 'Pesanan berhasil dibatalkan oleh admin',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function getCollectorManifest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const orders = await listCollectorOrders(req.user!.id, {
      status: req.query.status as OrderStatus | undefined,
      date: req.query.date as string | undefined,
      mode: req.query.mode as OrderMode | undefined,
    });
    sendSuccess(res, {
      message: 'Manifest tugas kurir berhasil dimuat',
      data: orders,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAvailablePickups(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const orders = await listAvailablePickupOrders();
    sendSuccess(res, {
      message: 'Daftar penjemputan tersedia berhasil dimuat',
      data: orders,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchClaimOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await claimPickupOrder(String(req.params.id), req.user!.id);
    sendSuccess(res, {
      message: 'Tugas penjemputan berhasil diambil',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchDeclineOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await declineAssignedOrder(String(req.params.id), req.user!.id, req.body.reason);
    sendSuccess(res, {
      message: 'Tugas dikembalikan ke antrean penjemputan',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchCourierLocation(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { lat, lng } = req.body as { lat: number; lng: number };
    const result = await updateCourierOrderLocation(String(req.params.id), req.user!.id, lat, lng);
    sendSuccess(res, {
      message: 'Lokasi kurir berhasil diperbarui',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchCollectorCancelOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await cancelOrderByCollector(String(req.params.id), req.user!.id, req.body.reason);
    sendSuccess(res, {
      message: 'Pesanan dibatalkan di lapangan dan dilaporkan ke admin',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function getDropOffByCode(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await lookupSelfDropOffByCode(String(req.params.bookingCode));
    sendSuccess(res, {
      message: 'Data setor mandiri ditemukan',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchOrderOnTheWay(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await markOrderOnTheWay(String(req.params.id), req.user!.id);
    sendSuccess(res, {
      message: 'Status pesanan diperbarui ke Menuju Lokasi',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}

export async function postVerifyOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  const uploadedPath = req.file?.path;
  try {
    let rawItems: unknown = req.body.items;
    if (typeof rawItems === 'string') {
      try {
        rawItems = JSON.parse(rawItems);
      } catch {
        throw new AppError(400, 'INVALID_ITEMS_JSON', 'Format JSON items timbangan tidak valid');
      }
    }

    const parsed = verifyOrderPayloadSchema.safeParse({
      items: rawItems,
      collectorNotes: req.body.collectorNotes || undefined,
      dropPointId: req.body.dropPointId || undefined,
    });

    if (!parsed.success) {
      throw parsed.error;
    }

    const proofImageUrl = req.file ? `/uploads/proofs/${req.file.filename}` : undefined;
    const result = await verifyAndCompleteOrder(
      String(req.params.id),
      req.user!.id,
      parsed.data,
      proofImageUrl
    );

    sendSuccess(res, {
      message: 'Verifikasi timbangan berhasil dan Eco-Points telah dikreditkan',
      data: result,
    });
  } catch (err) {
    removeUploadedFileSafe(uploadedPath);
    next(err);
  }
}

export async function postOrderReview(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const review = await submitOrderReview(String(req.params.id), req.user!.id, req.body);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Terima kasih! Penilaian kurir berhasil disimpan',
      data: review,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyCollectorReputation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reputation = await getCollectorReputation(req.user!.id);
    sendSuccess(res, {
      message: 'Data reputasi kurir berhasil dimuat',
      data: reputation,
    });
  } catch (err) {
    next(err);
  }
}

export async function getBandungLeaderboard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const categoryId = typeof req.query.categoryId === 'string' && req.query.categoryId.trim() ? req.query.categoryId.trim() : undefined;
    const period = req.query.period === 'month' ? 'month' : 'all';
    const leaderboard = await getCommunityLeaderboard(req.user!.id, { categoryId, period });
    sendSuccess(res, {
      message: 'Papan peringkat kontributor Bandung berhasil dimuat',
      data: leaderboard,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchRescheduleMyOrder(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const order = await rescheduleMyOrder(String(req.params.id), req.user!.id, req.body);
    sendSuccess(res, {
      message: 'Jadwal pesanan berhasil diperbarui',
      data: order,
    });
  } catch (err) {
    next(err);
  }
}
