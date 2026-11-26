import { cn } from '@/lib/utils';

interface EcoDropLogoProps {
  variant?: 'default' | 'inverted';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 28, text: 'text-[17px]' },
  md: { icon: 32, text: 'text-[19px]' },
  lg: { icon: 38, text: 'text-[22px]' },
};

export function EcoDropLogo({
  variant = 'default',
  size = 'md',
  showWordmark = true,
  className,
}: EcoDropLogoProps) {
  const { icon, text } = SIZE_MAP[size];
  const isInverted = variant === 'inverted';

  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      {/* Official EcoDrop Concept C — E-Loop Monogram */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 256 256"
        width={icon}
        height={icon}
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          fill={isInverted ? '#FFFFFF' : '#18181B'}
          fillRule="evenodd"
          d="M128 24 C70.56 24 24 70.56 24 128 C24 185.44 70.56 232 128 232 C175.46 232 215.48 200.18 227.98 156.72 L182.4 156.72 C172.3 175.42 151.78 188 128 188 C94.86 188 68 161.14 68 128 C68 94.86 94.86 68 128 68 C151.78 68 172.3 80.58 182.4 99.28 L227.98 99.28 C215.48 55.82 175.46 24 128 24 Z"
        />
        <rect
          x="108"
          y="110"
          width="120"
          height="36"
          rx="18"
          fill={isInverted ? '#2A9AA1' : '#155E63'}
        />
      </svg>

      {showWordmark && (
        <span
          className={cn(
            'font-brand font-extrabold leading-none tracking-[-0.03em]',
            text,
            isInverted ? 'text-white' : 'text-foreground'
          )}
        >
          Eco<span className={isInverted ? 'text-[#5BC2C9]' : 'text-[#155E63]'}>Drop</span>
        </span>
      )}
    </span>
  );
}
