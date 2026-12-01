'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Command, defaultFilter } from 'cmdk';
import { Description, Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import {
  Search,
  FileText,
  Package,
  Ship,
  Users,
  Settings,
  Home,
  TrendingUp,
  Car,
  Compass,
  CreditCard,
  Truck,
  PlusCircle,
  Clock,
  Landmark,
  BookOpen,
  Calendar,
  Layers,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import { StatusBadge } from '@/components/design-system';
import { setGlobalTheme, setGlobalDensity } from '@/hooks/useTheme';
import { openUniversalShipmentExport } from '@/components/shipments/UniversalShipmentExportModal';

interface ShipmentSearchHit {
  id: string;
  vehicleYear: number | null;
  vehicleMake: string | null;
  vehicleModel: string | null;
  vehicleVIN: string | null;
  status: string;
  user: { name: string | null; email: string };
}

interface ContainerSearchHit {
  id: string;
  containerNumber: string;
  vesselName: string | null;
  destinationPort: string | null;
  status: string;
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [shipmentHits, setShipmentHits] = useState<ShipmentSearchHit[]>([]);
  const [containerHits, setContainerHits] = useState<ContainerSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const isActionFilter = search.trimStart().startsWith('>');

  // Live multi-entity lookup (Shipments & Containers)
  useEffect(() => {
    const term = search.trim();
    setShipmentHits([]);
    setContainerHits([]);
    setSearchError(false);
    if (!open || isActionFilter || term.length < 2) {
      setSearching(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      async function lookup<T>(url: string, key: string): Promise<T[]> {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error('Search unavailable');
        const data = await response.json();
        return Array.isArray(data[key]) ? data[key].slice(0, 5) : [];
      }

      const [shipments, containers] = await Promise.allSettled([
        lookup<ShipmentSearchHit>(`/api/shipments?search=${encodeURIComponent(term)}&limit=5&page=1`, 'shipments'),
        lookup<ContainerSearchHit>(`/api/containers?search=${encodeURIComponent(term)}&limit=5&page=1`, 'containers'),
      ]);
      if (cancelled) return;
      setShipmentHits(shipments.status === 'fulfilled' ? shipments.value : []);
      setContainerHits(containers.status === 'fulfilled' ? containers.value : []);
      setSearchError(shipments.status === 'rejected' || containers.status === 'rejected');
      setSearching(false);
    }, 200);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [search, open, isActionFilter]);

  useEffect(() => {
    if (!open) {
      setSearch('');
      setShipmentHits([]);
      setContainerHits([]);
    }
  }, [open]);

  const vehicleLabel = (hit: ShipmentSearchHit) =>
    [hit.vehicleYear, hit.vehicleMake, hit.vehicleModel].filter(Boolean).join(' ').trim() || 'Vehicle';

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };

    const handleOpenEvent = () => onOpenChange(true);

    document.addEventListener('keydown', down);
    window.addEventListener('open-global-search', handleOpenEvent);
    return () => {
      document.removeEventListener('keydown', down);
      window.removeEventListener('open-global-search', handleOpenEvent);
    };
  }, [open, onOpenChange]);

  const runCommand = useCallback(
    (command: () => void) => {
      onOpenChange(false);
      command();
    },
    [onOpenChange]
  );

  return (
    <Dialog open={open} onClose={() => onOpenChange(false)} className="fixed inset-0 z-[1100]">
      <DialogBackdrop className="fixed inset-0 bg-black/40" />
      <div className="fixed inset-0 flex items-start justify-center overflow-y-auto p-3 pt-[8dvh] sm:pt-[12dvh]">
        <DialogPanel className="flex max-h-[84dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--panel)] text-[var(--text-primary)] shadow-2xl sm:max-h-[76dvh]">
          <DialogTitle className="sr-only">Global Command Menu</DialogTitle>
          <Description className="sr-only">Search shipments by VIN, find containers, or type &gt; to run an action. Use the arrow keys to navigate and Enter to select.</Description>
          <Command
            label="Search shipments, containers and commands"
            filter={(value, query, keywords) => value.startsWith('shipment:') || value.startsWith('container:')
              ? 1
              : defaultFilter(value, query.trim().replace(/^>\s*/, ''), keywords)}
            className="flex min-h-0 flex-col [&_[cmdk-item]]:min-h-11 [&_[cmdk-item]>svg]:shrink-0 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-[var(--text-secondary)]"
          >
        <div className="flex shrink-0 items-center gap-3 border-b border-[var(--border)] px-3 bg-[var(--background)] sm:px-4">
          <Search className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
          <Command.Input
            data-autofocus
            value={search}
            onValueChange={setSearch}
            placeholder="Search VIN, container or action…"
            className="min-w-0 flex-1 bg-transparent py-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none"
          />
          <button type="button" onClick={() => onOpenChange(false)} aria-label="Close search" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--panel)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div role="status" aria-live="polite" aria-atomic="true" className="shrink-0 text-sm text-[var(--text-secondary)]">
          {searching && <p className="flex items-center gap-2 px-4 py-3"><Clock className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />Searching shipments and containers…</p>}
          {searchError && <p className="px-4 py-3">Some records couldn’t load. Try your search again, or open Shipments or Containers from navigation.</p>}
        </div>
        <Command.List label="Search results and actions" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {!searching && !searchError && <Command.Empty className="px-4 py-8 text-center text-sm text-[var(--text-secondary)]">No matching records or actions found. Try a different VIN, container number or action.</Command.Empty>}

          {/* Quick Actions (Always visible or when > typed) */}
          <Command.Group heading="Quick Actions" className="px-2 py-1.5">
            <Command.Item
              onSelect={() => runCommand(() => openUniversalShipmentExport())}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
              <div className="flex items-center justify-between w-full">
                <span className="font-medium text-sm">Export Shipments (Excel / CSV)</span>
                <span className="hidden text-xs font-medium text-[var(--text-secondary)] sm:inline">Universal Export</span>
              </div>
            </Command.Item>

            <Command.Item
              onSelect={() => runCommand(() => router.push('/dashboard/shipments/new'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <PlusCircle className="w-4 h-4 text-[var(--accent-gold,#D4AF37)]" />
              <span className="font-medium text-sm">Create New Shipment</span>
            </Command.Item>

            <Command.Item
              onSelect={() => runCommand(() => router.push('/dashboard/containers/new'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <Package className="w-4 h-4 text-amber-600" />
              <span className="font-medium text-sm">New Container Booking</span>
            </Command.Item>

            <Command.Item
              onSelect={() => runCommand(() => router.push('/dashboard/invoices/new'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <FileText className="w-4 h-4 text-blue-600" />
              <span className="font-medium text-sm">Create Customer Invoice</span>
            </Command.Item>

            <Command.Item
              onSelect={() => runCommand(() => router.push('/dashboard/finance/record-payment'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span className="font-medium text-sm">Record Payment / Transaction</span>
            </Command.Item>

            <Command.Item
              onSelect={() => runCommand(() => router.push('/dashboard/finance/banking'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <Landmark className="w-4 h-4 text-indigo-600" />
              <span className="font-medium text-sm">Import Bank CSV Statement</span>
            </Command.Item>

            <Command.Item
              onSelect={() => runCommand(() => router.push('/dashboard/operations'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <Layers className="w-4 h-4 text-amber-500" />
              <div className="flex items-center justify-between w-full">
                <span className="font-medium text-sm">Drag & Drop Operations Board</span>
                <span className="hidden text-xs font-medium text-[var(--accent-gold-text)] sm:inline">Dispatch</span>
              </div>
            </Command.Item>

            <Command.Item
              onSelect={() => runCommand(() => router.push('/dashboard/finance/ledger'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <BookOpen className="w-4 h-4 text-violet-600" />
              <span className="font-medium text-sm">Open General Ledger</span>
            </Command.Item>

            {/* Layout Density Commands */}
            <Command.Item
              onSelect={() => runCommand(() => setGlobalDensity('compact'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <Minimize2 className="w-4 h-4 text-amber-500" />
              <div className="flex items-center justify-between w-full">
                <span className="font-medium text-sm">Switch to Compact Theme (High Density)</span>
                <span className="text-[10px] uppercase font-bold text-[var(--text-secondary)]">Layout</span>
              </div>
            </Command.Item>

            <Command.Item
              onSelect={() => runCommand(() => setGlobalDensity('comfortable'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <Maximize2 className="w-4 h-4 text-emerald-500" />
              <div className="flex items-center justify-between w-full">
                <span className="font-medium text-sm">Switch to Comfort Theme (Relaxed)</span>
                <span className="text-[10px] uppercase font-bold text-[var(--text-secondary)]">Layout</span>
              </div>
            </Command.Item>

            {/* Theme Mode Commands */}
            <Command.Item
              onSelect={() => runCommand(() => setGlobalTheme('dark'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <Moon className="w-4 h-4 text-purple-500" />
              <div className="flex items-center justify-between w-full">
                <span className="font-medium text-sm">Switch to Dark Theme</span>
                <span className="text-[10px] uppercase font-bold text-[var(--text-secondary)]">Theme</span>
              </div>
            </Command.Item>

            <Command.Item
              onSelect={() => runCommand(() => setGlobalTheme('light'))}
              className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
            >
              <Sun className="w-4 h-4 text-amber-500" />
              <div className="flex items-center justify-between w-full">
                <span className="font-medium text-sm">Switch to Light Theme</span>
                <span className="text-[10px] uppercase font-bold text-[var(--text-secondary)]">Theme</span>
              </div>
            </Command.Item>
          </Command.Group>

          <Command.Separator className="h-px bg-[var(--border)] my-2" />

          {/* Container Search Hits */}
          {containerHits.length > 0 && !isActionFilter && (
            <>
              <Command.Group heading="Containers" className="px-2 py-1.5">
                {containerHits.map((container) => (
                  <Command.Item
                    key={container.id}
                    value={`container:${container.id}`}
                    onSelect={() => runCommand(() => router.push(`/dashboard/containers/${container.id}`))}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Package className="w-4 h-4 text-amber-600 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-sm block truncate">
                          {container.containerNumber}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] block truncate">
                          {container.vesselName ? `Vessel: ${container.vesselName}` : 'No vessel'} · {container.destinationPort || 'Port TBD'}
                        </span>
                      </div>
                    </div>
                    <StatusBadge status={container.status} size="sm" />
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Separator className="h-px bg-[var(--border)] my-2" />
            </>
          )}

          {/* Shipment Search Hits */}
          {shipmentHits.length > 0 && !isActionFilter && (
            <>
              <Command.Group heading="Shipments & Cargo" className="px-2 py-1.5">
                {shipmentHits.map((hit) => (
                  <Command.Item
                    key={hit.id}
                    value={`shipment:${hit.id}`}
                    onSelect={() => runCommand(() => router.push(`/dashboard/shipments/${hit.id}`))}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Car className="w-4 h-4 text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold text-sm block truncate">{vehicleLabel(hit)}</span>
                        <span className="text-xs text-[var(--text-secondary)] block truncate">
                          {hit.vehicleVIN ? <span className="font-mono font-medium">VIN: {hit.vehicleVIN} · </span> : ''}
                          {hit.user.name || hit.user.email}
                        </span>
                      </div>
                    </div>
                    <StatusBadge status={hit.status} size="sm" />
                  </Command.Item>
                ))}
              </Command.Group>
              <Command.Separator className="h-px bg-[var(--border)] my-2" />
            </>
          )}

          {/* Core Navigation */}
          {!isActionFilter && (
            <Command.Group heading="Navigation" className="px-2 py-1.5">
              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <Home className="w-4 h-4" />
                <span className="font-medium text-sm">Dashboard Overview</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/shipments'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <Ship className="w-4 h-4" />
                <span className="font-medium text-sm">Shipments</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/containers'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <Package className="w-4 h-4" />
                <span className="font-medium text-sm">Containers</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/customers'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <Users className="w-4 h-4" />
                <span className="font-medium text-sm">Customers & Accounts</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/transits'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <Compass className="w-4 h-4" />
                <span className="font-medium text-sm">Transits & Locations</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/dispatches'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <Truck className="w-4 h-4" />
                <span className="font-medium text-sm">Dispatches</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/operations'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <Layers className="w-4 h-4 text-amber-500" />
                <span className="font-medium text-sm">Operations Command Board</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/invoices'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <FileText className="w-4 h-4" />
                <span className="font-medium text-sm">Invoices & Billing</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/finance/reports/aging'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <Calendar className="w-4 h-4" />
                <span className="font-medium text-sm">Aging Schedule Report</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/analytics'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <TrendingUp className="w-4 h-4" />
                <span className="font-medium text-sm">Analytics</span>
              </Command.Item>

              <Command.Item
                onSelect={() => runCommand(() => router.push('/dashboard/settings'))}
                className="flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer hover:bg-[var(--background)] data-[selected=true]:bg-[var(--background)]"
              >
                <Settings className="w-4 h-4" />
                <span className="font-medium text-sm">Settings</span>
              </Command.Item>
            </Command.Group>
          )}
        </Command.List>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--border)] bg-[var(--background)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          <span>Type <kbd className="px-1.5 py-0.5 bg-[var(--panel)] text-[var(--text-primary)] border border-[var(--border)] rounded shadow-2xs font-mono">&gt;</kbd> for actions</span>
          <span>↑↓ Navigate · ↵ Select · ESC Close</span>
        </div>
          </Command>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
