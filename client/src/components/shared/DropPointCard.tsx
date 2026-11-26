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
        'ios-card w-full border bg-card p-4 text-left transition-[border-color,background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-primary bg-card ring-1 ring-primary'
          : 'border-border hover:border-foreground/25 hover:bg-card'
      )}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="truncate font-display text-[15px] font-bold text-foreground">
            {dropPoint.name}
          </h3>
          <p className="mt-0.5 line-clamp-1 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{dropPoint.address}</span>
          </p>
        </div>

        {dropPoint.distanceKm !== null && (
          <span
            className={cn(
              'tabular-data shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
              selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
            )}
          >
            {formatKm(dropPoint.distanceKm)}
          </span>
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
            className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground/80"
          >
            {cat.name}
          </span>
        ))}
        {extraCount > 0 && (
          <span className="tabular-data rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            +{extraCount} lainnya
          </span>
        )}
      </div>
    </button>
  );
}
