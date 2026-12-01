'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { SiteMark } from '@/components/brand/SiteLogo';
import { Button } from '@/components/design-system';
import { useHydrated } from '@/hooks/useHydrated';

const navigation = [
  { name: 'Tracking', href: '/tracking' },
  { name: 'Contact the team', href: 'mailto:support@ampratorsys.com' },
];

export default function Header({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  const hydrated = useHydrated();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (breakpoint.matches) setIsMobileMenuOpen(false); };
    breakpoint.addEventListener('change', closeOnDesktop);
    return () => breakpoint.removeEventListener('change', closeOnDesktop);
  }, []);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-[100] border-b border-[var(--border)] bg-[var(--panel)] text-[var(--text-primary)]">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="Amprator Shipping home" className="flex min-h-11 shrink-0 items-center gap-3 rounded-lg">
            <SiteMark size={40} className="!h-10 !w-10" priority />
            <span className="text-base font-semibold tracking-tight sm:text-lg">AMPRATOR</span>
          </Link>
          <nav aria-label="Main navigation" className="ml-auto hidden items-center gap-2 lg:flex">
            {navigation.map((item) => (
              <Link key={item.href} href={item.href} aria-current={pathname === item.href ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-medium transition-colors hover:bg-[var(--background)] ${pathname === item.href ? 'text-[var(--accent-gold-text)]' : 'text-[var(--text-secondary)]'}`}>
                {item.name}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Button href={isAuthenticated ? '/dashboard' : '/auth/signin'} variant="outline" className="!min-h-11 !rounded-xl">
              {isAuthenticated ? 'Dashboard' : 'Sign in'}
            </Button>
            <button type="button" onClick={() => setIsMobileMenuOpen(true)} disabled={!hydrated} aria-label="Open navigation menu" aria-expanded={isMobileMenuOpen} aria-controls="public-navigation" className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--panel)] transition-colors hover:bg-[var(--background)] lg:hidden">
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <Dialog open={isMobileMenuOpen} onClose={setIsMobileMenuOpen} className="fixed inset-0 z-[200]">
        <div className="fixed inset-0 bg-[rgba(var(--text-primary-rgb),0.35)]" aria-hidden="true" />
        <DialogPanel id="public-navigation" className="fixed inset-y-0 right-0 flex w-full max-w-sm flex-col overflow-y-auto bg-[var(--panel)] p-6 text-[var(--text-primary)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-5">
            <DialogTitle className="text-lg font-semibold">Navigation</DialogTitle>
            <button type="button" onClick={() => setIsMobileMenuOpen(false)} aria-label="Close navigation menu" className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-[var(--background)]">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Mobile navigation" className="my-6 space-y-2">
            {navigation.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setIsMobileMenuOpen(false)} aria-current={pathname === item.href ? 'page' : undefined} className="flex min-h-12 items-center justify-between rounded-xl px-3 py-3 text-base font-medium transition-colors hover:bg-[var(--background)]">
                {item.name}<ArrowUpRight className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
              </Link>
            ))}
          </nav>
          <Button href={isAuthenticated ? '/dashboard' : '/auth/signin'} fullWidth onClick={() => setIsMobileMenuOpen(false)} className="!min-h-12 !rounded-xl">
            {isAuthenticated ? 'Go to dashboard' : 'Sign in'}
          </Button>
        </DialogPanel>
      </Dialog>
    </>
  );
}
