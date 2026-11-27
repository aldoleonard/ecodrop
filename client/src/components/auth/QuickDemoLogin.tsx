import { Loader2, ShieldCheck, Truck, User } from 'lucide-react';
import { Role } from '@/types/auth';

interface DemoAccount {
  role: Role;
  label: string;
  subtitle: string;
  email: string;
  password: string;
  icon: typeof User;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'USER',
    label: 'Warga',
    subtitle: 'Setor & Eco-Wallet',
    email: 'warga@ecodrop.id',
    password: 'EcoDrop123!',
    icon: User,
  },
  {
    role: 'COLLECTOR',
    label: 'Kurir',
    subtitle: 'Tugas & Timbang',
    email: 'kurir@ecodrop.id',
    password: 'EcoDrop123!',
    icon: Truck,
  },
  {
    role: 'ADMIN',
    label: 'Admin',
    subtitle: 'Dispatch & Analitik',
    email: 'admin@ecodrop.id',
    password: 'EcoDrop123!',
    icon: ShieldCheck,
  },
];

interface QuickDemoLoginProps {
  loadingRole: Role | null;
  disabled: boolean;
  onSelect: (email: string, password: string, role: Role) => void;
}

export function QuickDemoLogin({ loadingRole, disabled, onSelect }: QuickDemoLoginProps) {
  return (
    <div className="space-y-3">
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-border/80" />
        </div>
        <span className="relative bg-card px-3 text-xs font-medium text-muted-foreground">
          Atau uji cepat akun demo
        </span>
      </div>

      <div className="ios-subcard grid grid-cols-1 gap-2 bg-background p-2 sm:grid-cols-3">
        {DEMO_ACCOUNTS.map((account) => {
          const Icon = account.icon;
          const isLoading = loadingRole === account.role;
          return (
            <button
              key={account.role}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(account.email, account.password, account.role)}
              className="flex flex-col items-start gap-1.5 rounded-[16px] bg-card p-3.5 text-left transition-[background-color,transform] duration-150 hover:bg-[#E9F4F4] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-background text-[#155E63]">
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Icon className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <span className="mt-1 font-display text-sm font-bold text-foreground">
                {account.label}
              </span>
              <span className="text-[11px] text-muted-foreground">{account.subtitle}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
