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
    subtitle: 'Booking & Eco-Wallet',
    email: 'warga@ecodrop.id',
    password: 'EcoDrop123!',
    icon: User,
  },
  {
    role: 'COLLECTOR',
    label: 'Kurir',
    subtitle: 'Manifest & Timbang',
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
    <div className="space-y-2.5">
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-border" />
        </div>
        <span className="relative bg-card px-2.5 text-xs font-medium text-muted-foreground">
          Atau uji cepat dengan akun demo
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-border bg-muted p-3 sm:grid-cols-3">
        {DEMO_ACCOUNTS.map((account) => {
          const Icon = account.icon;
          const isLoading = loadingRole === account.role;
          return (
            <button
              key={account.role}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(account.email, account.password, account.role)}
              className="flex flex-col items-start gap-1 rounded-lg border border-border bg-card p-3 text-left transition-colors duration-150 hover:border-primary hover:bg-primary-soft/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-muted text-primary">
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <span className="tabular-data text-[11px] font-medium text-muted-foreground">
                  {account.role}
                </span>
              </div>
              <span className="mt-1 text-sm font-semibold text-foreground">
                Masuk sebagai {account.label}
              </span>
              <span className="text-xs text-muted-foreground">{account.subtitle}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
