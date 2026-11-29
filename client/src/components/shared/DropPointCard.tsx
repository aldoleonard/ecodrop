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
  const visibleCategories = dropPoint.categories.slice(0, 2);
  const extraCount = Math.max(0, dropPoint.categories.length - visibleCategories.length);

  return (
    <button
      type="button"
      onClick={() => onSelect(dropPoint)}
      className={cn(
        'ios-subcard w-full select-none touch-manipulation p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'bg-secondary text-secondary-foreground'
          : 'bg-card text-foreground hover:bg-primary-soft'
      )}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="truncate font-display text-[15px] font-bold text-foreground">
            {dropPoint.name}
          </h3>
          <p
            className={cn(
              'mt-0.5 line-clamp-1 flex items-center gap-1 text-xs',
              selected ? 'text-tertiary/85' : 'text-muted-foreground'
            )}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{dropPoint.address}</span>
          </p>
        </div>

        {dropPoint.distanceKm !== null && (
          <span
            className={cn(
              'tabular-data shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
              selected ? 'bg-primary text-white' : 'bg-surface-low text-foreground'
            )}
          >
            {formatKm(dropPoint.distanceKm)}
          </span>
        )}
      </div>

      <div
        className={cn(
          'mt-2 flex items-center gap-1.5 text-xs',
          selected ? 'text-tertiary/85' : 'text-muted-foreground'
        )}
      >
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

      {/* Strictly 2 categories + "+N lainnya" on 1 uniform row so every card has identical height */}
      <div className="mt-3 flex items-center gap-1.5 overflow-hidden">
        {visibleCategories.map((cat) => (
          <span
            key={cat.id}
            className={cn(
              'truncate rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
              selected ? 'bg-card text-foreground' : 'bg-surface-low text-foreground/85'
            )}
          >
            {cat.name}
          </span>
        ))}
        {extraCount > 0 && (
          <span
            className={cn(
              'tabular-data shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold',
              selected ? 'bg-card text-tertiary' : 'bg-primary-soft text-tertiary'
            )}
          >
            +{extraCount} lainnya
          </span>
        )}
      </div>
    </button>
  );
}
