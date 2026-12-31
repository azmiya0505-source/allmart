import type { ReactNode } from 'react';
import { AccountSidebar } from '../../components/account';

/**
 * Shared responsive Account layout: left sidebar on desktop, horizontal tab strip on mobile.
 * Reused across `/account/profile`, `/account/listings`, and `/account/orders`.
 */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="py-2 tablet:py-4">
      <div className="flex flex-col gap-6 desktop:flex-row desktop:items-start">
        <AccountSidebar />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
