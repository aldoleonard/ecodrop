import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertOctagon, Camera, CheckCircle2, Loader2, Minus, Plus, Scale, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatKg, formatPoints } from '@/lib/utils';
import { OrderDto } from '@/types/order';

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface WeighingVerificationModalProps {
  order: OrderDto | null;
  onClose: () => void;
  onCompleted: () => void;
}

export function WeighingVerificationModal({
  order,
  onClose,
  onCompleted,
}: WeighingVerificationModalProps) {
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [collectorNotes, setCollectorNotes] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Preserve last order while exit animation plays
  const [cachedOrder, setCachedOrder] = useState<OrderDto | null>(order);

  useEffect(() => {
    if (!order) return;
    setCachedOrder(order);
    setWeights(Object.fromEntries(order.items.map((item) => [item.id, String(item.estimatedWeightKg)])));
    setCollectorNotes('');
    setProofFile(null);
    setFileError(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [order]);

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const activeOrder = order ?? cachedOrder;

  const summary = useMemo(() => {
    if (!activeOrder) {
      return {
        totalEst: 0,
        totalAct: 0,
        totalPoints: 0,
        totalCo2: 0,
        totalDevPercent: 0,
        requiresNotes: false,
      };
    }

    let totalEst = 0;
    let totalAct = 0;
    let totalPoints = 0;
    let totalCo2 = 0;
    let maxDevPercent = 0;

    for (const item of activeOrder.items) {
      const est = item.estimatedWeightKg;
      const act = Number(weights[item.id] || 0);
      const validAct = Number.isNaN(act) || act < 0 ? 0 : act;
      totalEst += est;
      totalAct += validAct;
      totalPoints += Math.round(validAct * item.pointsPerKgSnapshot);
      totalCo2 += validAct * item.co2FactorSnapshot;

      if (est > 0) {
        const dev = (Math.abs(validAct - est) / est) * 100;
        if (dev > maxDevPercent) maxDevPercent = dev;
      }
    }

    const totalDevPercent = totalEst > 0 ? (Math.abs(totalAct - totalEst) / totalEst) * 100 : 0;
    const requiresNotes = maxDevPercent > 20 || totalDevPercent > 20;

    return {
      totalEst,
      totalAct: Math.round(totalAct * 100) / 100,
      totalPoints,
      totalCo2: Math.round(totalCo2 * 100) / 100,
      totalDevPercent: Math.round(totalDevPercent),
      requiresNotes,
    };
  }, [activeOrder, weights]);

  function handleFileChange(file: File | null) {
    setFileError(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setProofFile(null);

    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setFileError('Format file harus JPG, PNG, atau WebP.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setFileError('Ukuran file melebihi batas maksimal 2 MB.');
      return;
    }

    setProofFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!order) return;

    if (summary.totalAct <= 0) {
      toast.error('Total berat aktual harus lebih dari 0 kg');
      return;
    }

    if (summary.requiresNotes && collectorNotes.trim().length < 5) {
      toast.error('Selisih timbangan > 20%. Isi catatan selisih minimal 5 karakter.');
      return;
    }

    const formData = new FormData();
    const itemsPayload = order.items.map((item) => ({
      orderItemId: item.id,
      actualWeightKg: Number(weights[item.id] || 0),
    }));
    formData.append('items', JSON.stringify(itemsPayload));
    if (collectorNotes.trim()) {
      formData.append('collectorNotes', collectorNotes.trim());
    }
    if (proofFile) {
      formData.append('proofImage', proofFile);
    }

    setSubmitting(true);
    try {
      await api.post(`/collector/orders/${order.id}/verify`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(`Order ${order.bookingCode} selesai! ${formatPoints(summary.totalPoints)} dikirim ke warga.`);
      onCompleted();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyelesaikan verifikasi timbangan'));
    } finally {
      setSubmitting(false);
    }
  }

  function stepWeight(itemId: string, delta: number) {
    setWeights((prev) => {
      const current = Number(prev[itemId] || 0);
      const safe = Number.isNaN(current) ? 0 : current;
      const next = Math.min(500, Math.max(0, Math.round((safe + delta) * 10) / 10));
      return { ...prev, [itemId]: String(next) };
    });
  }

  return (
    <Modal
      open={Boolean(order)}
      onClose={onClose}
      canClose={!submitting}
      ariaLabel={`Verifikasi Timbangan ${activeOrder?.bookingCode ?? ''}`}
      className="max-w-xl"
      header={
        activeOrder && (
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Scale className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  Verifikasi Timbangan
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  <span className="code-mono font-semibold text-foreground">{activeOrder.bookingCode}</span> ·{' '}
                  {activeOrder.user.fullName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              aria-label="Tutup modal timbangan"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-secondary hover:text-tertiary disabled:opacity-40"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )
      }
      footer={
        activeOrder && (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="tonal"
              size="default"
              onClick={onClose}
              disabled={submitting}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="weighing-verification-form"
              size="default"
              disabled={submitting || (summary.requiresNotes && collectorNotes.trim().length < 5)}
              className="w-full sm:w-auto"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Memproses Transaksi...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Selesaikan &amp; Kirim Poin</span>
                </>
              )}
            </Button>
          </div>
        )
      }
    >
      {activeOrder && (
        <form id="weighing-verification-form" onSubmit={handleSubmit} className="space-y-4">
            {/* Item weight rows */}
            <div className="space-y-2.5">
              {activeOrder.items.map((item) => {
                const val = weights[item.id] ?? '';
                const numVal = Number(val || 0);
                const itemPts = Math.round((Number.isNaN(numVal) ? 0 : numVal) * item.pointsPerKgSnapshot);

                return (
                  <div
                    key={item.id}
                    className="ios-subcard border border-border bg-[#F6F5F2]/70 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor={`weight-${item.id}`} className="font-semibold text-foreground">
                        {item.wasteCategory.name}
                      </Label>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        Estimasi: {formatKg(item.estimatedWeightKg, 2)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="flex h-12 flex-1 items-center rounded-full border border-input bg-white p-1 transition-colors focus-within:border-[1.5px] focus-within:border-primary">
                        <button
                          type="button"
                          onClick={() => stepWeight(item.id, -0.5)}
                          disabled={submitting || numVal <= 0}
                          aria-label={`Kurangi berat ${item.wasteCategory.name}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition-colors hover:bg-[#E4E1DA] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>

                        <div className="relative flex flex-1 items-center justify-center">
                          <input
                            id={`weight-${item.id}`}
                            type="number"
                            inputMode="decimal"
                            step="0.1"
                            min="0"
                            max="500"
                            value={val}
                            onChange={(e) => setWeights((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            disabled={submitting}
                            className="w-full bg-transparent text-center text-base font-bold tabular-nums text-foreground focus:outline-none disabled:opacity-50"
                          />
                          <span className="pointer-events-none pr-3 text-xs font-medium text-muted-foreground">
                            kg
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => stepWeight(item.id, 0.5)}
                          disabled={submitting || numVal >= 500}
                          aria-label={`Tambah berat ${item.wasteCategory.name}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="w-24 text-right sm:w-28">
                        <p className="font-display text-sm font-bold tabular-nums text-[#155E63]">
                          {formatPoints(itemPts)}
                        </p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          @{item.pointsPerKgSnapshot}/kg
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Discrepancy > 20% Warning Banner */}
            {summary.requiresNotes && (
              <div
                role="alert"
                className="ios-subcard border border-[#9B2242]/25 bg-[#FFF5F7] p-4 text-xs text-[#9B2242]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-[#9B2242]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Selisih Timbangan Melebihi 20%</p>
                    <p className="mt-0.5 tabular-nums">
                      Estimasi {formatKg(summary.totalEst, 2)} vs Aktual {formatKg(summary.totalAct, 2)} (selisih{' '}
                      {summary.totalDevPercent}%).
                    </p>
                    <p className="mt-1">
                      Catatan selisih wajib diisi minimal 5 karakter sebelum menyelesaikan pesanan.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Collector notes */}
            <div className="space-y-1.5">
              <Label htmlFor="collector-notes">
                Catatan Timbangan {summary.requiresNotes ? '(Wajib · Selisih > 20%)' : '(Opsional)'}
              </Label>
              <textarea
                id="collector-notes"
                rows={2}
                value={collectorNotes}
                onChange={(e) => setCollectorNotes(e.target.value)}
                placeholder="Jelaskan kondisi limbah atau alasan selisih berat..."
                aria-invalid={summary.requiresNotes && collectorNotes.trim().length < 5}
                className="w-full resize-none rounded-[20px] border border-input bg-white px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-[1.5px] focus:border-primary focus:outline-none aria-[invalid=true]:border-[#9B2242]"
                disabled={submitting}
              />
            </div>

            {/* Proof Image Upload */}
            <div className="space-y-2">
              <Label htmlFor="proof-upload">Foto Bukti Timbangan (Opsional, JPG/PNG/WebP maks 2 MB)</Label>
              <label
                htmlFor="proof-upload"
                className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full border border-dashed border-input bg-[#F6F5F2]/70 px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-[#18181B] hover:bg-[#F6F5F2]"
              >
                <Camera className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                <span className="truncate">{proofFile ? proofFile.name : 'Pilih / Ambil Foto Bukti Timbangan'}</span>
                <input
                  id="proof-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  disabled={submitting}
                />
              </label>
              {fileError && <p className="text-xs text-[#9B2242]">{fileError}</p>}
              {previewUrl && (
                <div className="ios-subcard relative overflow-hidden border border-border">
                  <img src={previewUrl} alt="Pratinjau bukti timbangan" className="max-h-44 w-full object-cover" />
                </div>
              )}
            </div>

            {/* Live Final Preview */}
            <div className="space-y-1.5">
              <div className="ios-subcard grid grid-cols-3 gap-2 border border-[#155E63]/15 bg-[#E9F4F4] p-4 text-center">
                <div>
                  <p className="text-[11px] text-muted-foreground">Berat Aktual</p>
                  <p className="mt-0.5 font-display text-sm font-bold tabular-nums text-foreground">
                    {formatKg(summary.totalAct, 2)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Poin Dasar</p>
                  <p className="mt-0.5 font-display text-sm font-bold tabular-nums text-[#155E63]">
                    {formatPoints(summary.totalPoints)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Reduksi CO₂e</p>
                  <p className="mt-0.5 font-display text-sm font-bold tabular-nums text-[#155E63]">
                    {summary.totalCo2.toFixed(2)} kg
                  </p>
                </div>
              </div>
              <p className="px-1 text-center text-[11px] text-muted-foreground">
                Bonus Eco-Tier warga (+5% hingga +15%) dihitung otomatis saat transaksi selesai.
              </p>
            </div>
          </form>
      )}
    </Modal>
  );
}
