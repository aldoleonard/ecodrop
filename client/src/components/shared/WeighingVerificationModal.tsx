import { FormEvent, useMemo, useState } from 'react';
import { AlertOctagon, Camera, CheckCircle2, Loader2, Scale, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatKg, formatPoints } from '@/lib/utils';
import { OrderDto } from '@/types/order';

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface WeighingVerificationModalProps {
  order: OrderDto;
  onClose: () => void;
  onCompleted: () => void;
}

export function WeighingVerificationModal({
  order,
  onClose,
  onCompleted,
}: WeighingVerificationModalProps) {
  const [weights, setWeights] = useState<Record<string, string>>(() =>
    Object.fromEntries(order.items.map((item) => [item.id, String(item.estimatedWeightKg)]))
  );
  const [collectorNotes, setCollectorNotes] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const summary = useMemo(() => {
    let totalEst = 0;
    let totalAct = 0;
    let totalPoints = 0;
    let totalCo2 = 0;
    let maxDevPercent = 0;

    for (const item of order.items) {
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
  }, [order.items, weights]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Verifikasi Timbangan ${order.bookingCode}`}
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-border bg-card p-5 pb-8 shadow-lg sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-foreground">Verifikasi Timbangan</h2>
            </div>
            <p className="tabular-data mt-0.5 text-xs text-muted-foreground">
              {order.bookingCode} • {order.user.fullName}
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Tutup modal timbangan">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Item weight rows */}
          <div className="space-y-2.5">
            {order.items.map((item) => {
              const val = weights[item.id] ?? '';
              const numVal = Number(val || 0);
              const itemPts = Math.round((Number.isNaN(numVal) ? 0 : numVal) * item.pointsPerKgSnapshot);

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-border bg-muted/40 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor={`weight-${item.id}`} className="font-semibold">
                      {item.wasteCategory.name}
                    </Label>
                    <span className="tabular-data text-xs text-muted-foreground">
                      Estimasi: {formatKg(item.estimatedWeightKg, 2)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center gap-3">
                    <div className="relative flex-1">
                      <Input
                        id={`weight-${item.id}`}
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min="0"
                        max="500"
                        value={val}
                        onChange={(e) => setWeights((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        className="tabular-data h-12 pr-10 text-lg font-semibold"
                        disabled={submitting}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
                        kg
                      </span>
                    </div>
                    <div className="w-28 text-right">
                      <p className="tabular-data text-sm font-semibold text-accent-ink">
                        {formatPoints(itemPts)}
                      </p>
                      <p className="tabular-data text-[11px] text-muted-foreground">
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
              className="rounded-xl border border-rose-300 border-l-4 border-l-destructive bg-[#FFF1F2] p-3.5 text-xs text-destructive-ink"
            >
              <div className="flex items-start gap-2">
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Selisih Timbangan Melebihi 20%</p>
                  <p className="tabular-data mt-0.5">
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
              Catatan Timbangan {summary.requiresNotes ? '(Wajib — Selisih > 20%)' : '(Opsional)'}
            </Label>
            <textarea
              id="collector-notes"
              rows={2}
              value={collectorNotes}
              onChange={(e) => setCollectorNotes(e.target.value)}
              placeholder="Jelaskan kondisi limbah atau alasan selisih berat..."
              aria-invalid={summary.requiresNotes && collectorNotes.trim().length < 5}
              className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-destructive"
              disabled={submitting}
            />
          </div>

          {/* Proof Image Upload */}
          <div className="space-y-2">
            <Label htmlFor="proof-upload">Foto Bukti Timbangan (Opsional, JPG/PNG/WebP maks 2 MB)</Label>
            <label
              htmlFor="proof-upload"
              className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-muted/40 px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Camera className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{proofFile ? proofFile.name : 'Pilih / Ambil Foto Bukti Timbangan'}</span>
              <input
                id="proof-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                disabled={submitting}
              />
            </label>
            {fileError && <p className="text-xs text-destructive-ink">{fileError}</p>}
            {previewUrl && (
              <div className="relative overflow-hidden rounded-xl border border-border">
                <img src={previewUrl} alt="Pratinjau bukti timbangan" className="max-h-44 w-full object-cover" />
              </div>
            )}
          </div>

          {/* Live Final Preview */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-accent-border bg-accent-soft p-3.5 text-center">
            <div>
              <p className="text-[11px] text-muted-foreground">Berat Aktual</p>
              <p className="tabular-data text-sm font-bold text-foreground">{formatKg(summary.totalAct, 2)}</p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Poin Final</p>
              <p className="tabular-data text-sm font-bold text-accent-ink">
                {formatPoints(summary.totalPoints)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Reduksi CO₂e</p>
              <p className="tabular-data text-sm font-bold text-[#0E7490]">{summary.totalCo2.toFixed(2)} kg</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" size="lg" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button
              type="submit"
              size="lg"
              disabled={submitting || (summary.requiresNotes && collectorNotes.trim().length < 5)}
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
        </form>
      </div>
    </div>
  );
}
