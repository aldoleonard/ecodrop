import { Clock, MapPin } from 'lucide-react';
import { CapacityProgressBar } from '@/components/shared/CapacityProgressBar';
import { Badge } from '@/components/ui/badge';
import { cn, formatKm } from '@/lib/utils';
import { DropPoint } from '@/types/spatial';

interface DropPointCardProps {
  dropPoint: DropPoint;
  selected?: boolean;
  onSelect: (dropPoint: DropPoint) => void;
}

export function DropPointCard({ dropPoint, selected = false, onSelect }: DropPointCardProps) {
  const visibleCategories = dropPoint.categories.slice(0, 3);
  const extraCount = Math.max(0, dropPoint.categories.length - visibleCategories.length);

  return (
    <button
      type="button"
      onClick={() => onSelect(dropPoint)}
      className={cn(
        'w-full rounded-2xl border bg-card p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-primary bg-primary-soft/40 ring-1 ring-primary'
          : 'border-border hover:border-input hover:bg-slate-50/70'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-display text-[15px] font-semibold text-foreground">
            {dropPoint.name}
          </h3>
          <p className="mt-0.5 line-clamp-2 flex items-start gap-1 text-xs text-muted-foreground">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{dropPoint.address}</span>
          </p>
        </div>

        {dropPoint.distanceKm !== null && (
          <Badge variant="neutral" className="tabular-data shrink-0">
            {formatKm(dropPoint.distanceKm)}
          </Badge>
        )}
      </div>

      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="tabular-data">{dropPoint.operatingHours}</span>
        {!dropPoint.isActive && (
          <Badge variant="neutral" className="ml-auto">
            Tutup
          </Badge>
        )}
      </div>

      <div className="mt-3">
        <CapacityProgressBar
          currentLoadKg={dropPoint.currentLoadKg}
          maxCapacityKg={dropPoint.maxCapacityKg}
          occupancyPercent={dropPoint.occupancyPercent}
          capacityStatus={dropPoint.capacityStatus}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {visibleCategories.map((cat) => (
          <span
            key={cat.id}
            className="rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-slate-700"
          >
            {cat.name}
          </span>
        ))}
        {extraCount > 0 && (
          <span className="tabular-data rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            +{extraCount} lainnya
          </span>
        )}
      </div>
    </button>
  );
}
