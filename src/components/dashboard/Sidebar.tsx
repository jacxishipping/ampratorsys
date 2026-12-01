"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Session } from 'next-auth';
import type { LucideIcon } from 'lucide-react';
import {
	LayoutDashboard,
	Package,
	FileText,
	Search,
	ChartBar,
	Users,
	Receipt,
	ReceiptText,
	Landmark,
	Wallet,
	Truck,
	Bot,
	Network,
	PhoneCall,
	Route,
	ChevronUp,
	ChevronDown,
	ArrowLeftRight,
	Settings,
	Timer,
	ChevronLeft,
	ChevronRight,
	LogOut,
	X,
	Container,
	Kanban,
	Activity,
	BookOpen,
	Scale,
	Handshake,
	UserRound,
	UserCog,
} from 'lucide-react';
import { signOut, useSession } from 'next-auth/react';
import { AnimatePresence, motion } from 'framer-motion';
import { Dialog, DialogBackdrop, DialogPanel } from '@headlessui/react';
import { JXBox, JXButton, JXDivider, JXAvatar } from "@jacxishippingorg/jx-ui-react";
import { JacxiButton } from '@/components/design-system/JacxiButton';
import Tooltip from '@/components/design-system/Tooltip';
import { hasPermission, type Permission } from '@/lib/rbac';
import { useTheme } from '@/hooks/useTheme';
import SiteLogo from '@/components/brand/SiteLogo';

type NavigationItem = {
	name: string;
	href: string;
	icon: LucideIcon;
	requiredPermission?: Permission;
	allowedRoles?: string[];
};

type NavBadges = {
	agingShipments: number;
	overdueInvoices: number;
};

type BadgeColor = 'warning' | 'error';

type BadgeMap = Record<string, { count: number; color: BadgeColor }>;

const mainNavigation: NavigationItem[] = [
	{
		name: 'Dashboard',
		href: '/dashboard',
		icon: LayoutDashboard,
	},
];

const shipmentNavigation: NavigationItem[] = [
	{
		name: 'Shipments',
		href: '/dashboard/shipments',
		icon: Package,
		requiredPermission: 'shipments:view',
	},
	{
		name: 'Company Getpasses',
		href: '/dashboard/company-getpasses',
		icon: Timer,
		requiredPermission: 'shipments:manage',
	},
	{
		name: 'Containers',
		href: '/dashboard/containers',
		icon: Container,
		requiredPermission: 'containers:view',
	},
	{
		name: 'Dispatches',
		href: '/dashboard/dispatches',
		icon: Truck,
		requiredPermission: 'dispatches:manage',
	},
	{
		name: 'Operations Board',
		href: '/dashboard/operations',
		icon: Kanban,
		requiredPermission: 'shipments:manage',
	},
	{
		name: 'Transits',
		href: '/dashboard/transits',
		icon: Route,
		requiredPermission: 'transits:manage',
	},
	{
		name: 'Track Shipments',
		href: '/dashboard/tracking',
		icon: Search,
		requiredPermission: 'tracking:view',
	},
	{
		name: 'Tracking Diagnostics',
		href: '/dashboard/tracking-diagnostics',
		icon: Activity,
		requiredPermission: 'shipments:read_all',
	},
];

const financeNavigation: NavigationItem[] = [
	{
		name: 'Finance',
		href: '/dashboard/finance',
		icon: Landmark,
		requiredPermission: 'finance:view',
	},
	{
		name: 'Office Expenses',
		href: '/dashboard/finance/office-expenses',
		icon: ReceiptText,
		requiredPermission: 'finance:view',
	},
	{
		name: 'Banking',
		href: '/dashboard/finance/banking',
		icon: Wallet,
		requiredPermission: 'finance:view',
	},
	{
		name: 'Invoices',
		href: '/dashboard/invoices',
		icon: Receipt,
		requiredPermission: 'invoices:view',
	},
	{
		name: 'Company Ledgers',
		href: '/dashboard/finance/companies',
		icon: BookOpen,
		requiredPermission: 'finance:manage',
	},
	{
		name: 'Ledger Transfers',
		href: '/dashboard/finance/transfers',
		icon: ArrowLeftRight,
		requiredPermission: 'finance:manage',
	},
	{
		name: 'Price Comparison',
		href: '/dashboard/finance/price-comparison',
		icon: Scale,
		requiredPermission: 'finance:view',
	},
];

const companyNavigation: NavigationItem[] = [
	{
		name: 'Customers',
		href: '/dashboard/customers',
		icon: Users,
		requiredPermission: 'customers:view',
	},
	{
		name: 'Partner Portals',
		href: '/dashboard/partner-portals',
		icon: Handshake,
		requiredPermission: 'customers:manage',
	},
];

const aiDocumentNavigation: NavigationItem[] = [
	{
		name: 'Documents',
		href: '/dashboard/documents',
		icon: FileText,
		requiredPermission: 'documents:view',
	},
	{
		name: 'MCP Server',
		href: '/dashboard/mcp',
		icon: Network,
		requiredPermission: 'shipments:read_all',
	},
	{
		name: 'AI Logs',
		href: '/dashboard/ai-logs',
		icon: Bot,
		requiredPermission: 'shipments:read_all',
	},
	{
		name: 'Call Agent',
		href: '/dashboard/settings/call-agent',
		icon: PhoneCall,
		requiredPermission: 'users:manage',
		allowedRoles: ['admin'],
	},
];

const settingsNavigation: NavigationItem[] = [
	{
		name: 'My Profile',
		href: '/dashboard/profile',
		icon: UserRound,
	},
	{
		name: 'Settings',
		href: '/dashboard/settings',
		icon: Settings,
	},
];

const adminNavigation: NavigationItem[] = [
	{
		name: 'Analytics',
		href: '/dashboard/analytics',
		icon: ChartBar,
		requiredPermission: 'analytics:view',
	},
	{
		name: 'Users',
		href: '/dashboard/users',
		icon: UserCog,
		requiredPermission: 'users:manage',
	},
];

interface SidebarProps {
	mobileOpen?: boolean;
	onMobileClose?: () => void;
}

export default function Sidebar({ mobileOpen = false, onMobileClose }: SidebarProps) {
	const pathname = usePathname();
	const { data: session } = useSession();
	type AppUser = Session['user'] & { role?: string };
	const appUser = session?.user as AppUser | undefined;
	const userRole = appUser?.role;
	const visibleAdminItems = filterNavigationItems(adminNavigation, userRole);
	const hasActiveAdminItem = visibleAdminItems.some((item) => isNavigationItemActive(pathname, item.href));
	const [adminCollapsedPreference, setAdminCollapsedPreference] = useState(false);
	const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);

	const adminCollapsed = hasActiveAdminItem ? false : adminCollapsedPreference;
	const desktopDrawerWidth = isDesktopCollapsed ? 72 : 260;

	useEffect(() => {
		setAdminCollapsedPreference(window.localStorage.getItem(ADMIN_SECTION_STORAGE_KEY) === 'true');
		try {
			setIsDesktopCollapsed(window.localStorage.getItem('jacxi.sidebar_collapsed') === 'true');
		} catch {
			// ignore storage errors
		}
	}, []);

	const toggleAdminCollapsed = () => {
		setAdminCollapsedPreference((prev) => {
			const next = !prev;
			window.localStorage.setItem(ADMIN_SECTION_STORAGE_KEY, String(next));
			return next;
		});
	};

	const toggleDesktopCollapsed = () => {
		setIsDesktopCollapsed((prev) => {
			const next = !prev;
			try {
				window.localStorage.setItem('jacxi.sidebar_collapsed', String(next));
			} catch {
				// ignore storage errors
			}
			return next;
		});
	};

	return (
		<>
			{/* Mobile Drawer */}
			<Dialog open={mobileOpen} onClose={() => onMobileClose?.()} id="dashboard-mobile-navigation" className="fixed inset-0 z-[1030] md:hidden" aria-label="Navigation menu">
				<DialogBackdrop transition className="absolute inset-0 bg-black/50 transition-opacity duration-200 data-closed:opacity-0 motion-reduce:transition-none" />
				<DialogPanel
					as="aside"
					transition
					className="absolute bottom-0 left-0 top-0 flex w-[min(300px,85vw)] flex-col overflow-hidden border-r border-[var(--border)] text-[var(--text-primary)] shadow-[0_8px_24px_rgba(var(--text-primary-rgb),0.08)] transition-transform duration-200 data-closed:-translate-x-full motion-reduce:transition-none"
					style={{ background: 'var(--panel)' }}
				>
					<SidebarContent
						pathname={pathname}
						session={session}
						adminCollapsed={adminCollapsed}
						onToggleAdminCollapsed={toggleAdminCollapsed}
						onNavClick={onMobileClose}
						isMobile
					/>
				</DialogPanel>
			</Dialog>

			{/* Desktop Sidebar */}
			<aside
				aria-label="Sidebar navigation"
				className="hidden h-full shrink-0 overflow-hidden border-r border-[var(--border)] text-[var(--text-primary)] transition-[width] duration-200 motion-reduce:transition-none md:block"
				style={{
					width: desktopDrawerWidth,
					background: 'var(--panel)',
				}}
			>
				<SidebarContent
					pathname={pathname}
					session={session}
					adminCollapsed={adminCollapsed}
					onToggleAdminCollapsed={toggleAdminCollapsed}
					collapsed={isDesktopCollapsed}
					onToggleCollapse={toggleDesktopCollapsed}
				/>
			</aside>
		</>
	);
}

type NavItemProps = {
	item: NavigationItem;
	isActive: (href: string) => boolean;
	badge?: number;
	badgeColor?: BadgeColor;
	onNavClick?: () => void;
	collapsed?: boolean;
};

function NavItem({ item, isActive, badge, badgeColor, onNavClick, collapsed }: NavItemProps) {
	const { density } = useTheme();
	const isCompact = density === 'compact';
	const Icon = item.icon;
	const active = isActive(item.href);
	const router = useRouter();
	const linkRef = useRef<HTMLAnchorElement>(null);

	const handlePrefetch = () => {
		router.prefetch(item.href);
	};

	useEffect(() => {
		if (!active) return;
		const node = linkRef.current;
		if (!node || node.getClientRects().length === 0) return;
		node.scrollIntoView({ block: 'nearest' });
	}, [active]);

	const badgeStyles: Record<BadgeColor, { background: string; color: string; border: string }> = {
		warning: {
			background: 'rgba(var(--warning-rgb), 0.15)',
			color: 'var(--warning-dark)',
			border: '1px solid rgba(var(--warning-rgb), 0.3)',
		},
		error: {
			background: 'rgba(var(--error-rgb), 0.15)',
			color: 'var(--error-dark)',
			border: '1px solid rgba(var(--error-rgb), 0.3)',
		},
	};
	const badgeStyle = badgeColor ? badgeStyles[badgeColor] : null;
	const badgeLabel = typeof badge === 'number' && badge > 99 ? '99+' : badge;
	const tooltipTitle = typeof badge === 'number' && badge > 0 ? `${item.name} (${badgeLabel})` : item.name;

	const itemLink = (
		<Link
			ref={linkRef}
			href={item.href}
			onClick={onNavClick}
			onMouseEnter={handlePrefetch}
			onFocus={handlePrefetch}
			aria-current={active ? 'page' : undefined}
			className={[
				'group relative flex w-full items-center rounded-lg transition-colors duration-200',
				'focus-visible:!outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[rgba(var(--accent-gold-rgb),0.45)]',
				collapsed
					? 'min-h-10 justify-center px-0'
					: isCompact
						? 'min-h-11 gap-2 px-2.5 py-1 md:min-h-9'
						: 'min-h-11 gap-2.5 px-2.5 py-2 md:min-h-10',
				active
					? 'bg-[rgba(var(--accent-gold-rgb),0.14)] text-[var(--text-primary)] hover:bg-[rgba(var(--accent-gold-rgb),0.2)]'
					: 'text-[var(--text-secondary)] hover:bg-[rgba(var(--text-primary-rgb),0.04)] hover:text-[var(--text-primary)]',
			].join(' ')}
		>
			{active && (
				<span
					aria-hidden="true"
					className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-[var(--accent-gold)]"
				/>
			)}
			{collapsed && <span className="sr-only">{item.name}</span>}
			<span
				className={[
					'relative flex h-5 w-5 shrink-0 items-center justify-center',
					active
						? 'text-[var(--accent-gold-text)]'
						: 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]',
				].join(' ')}
			>
				<Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.25 : 1.75} />
				{collapsed && typeof badge === 'number' && badge > 0 && (
					<span
						aria-hidden="true"
						className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full ring-2 ring-[var(--panel)]"
						style={{ backgroundColor: badgeColor === 'error' ? 'var(--error)' : 'var(--warning)' }}
					/>
				)}
			</span>
			{!collapsed && (
				<span
					className={[
						'min-w-0 flex-1 truncate leading-5',
						active ? 'text-[0.875rem] font-semibold' : 'text-[0.875rem] font-medium',
					].join(' ')}
					style={isCompact ? { fontSize: '0.8125rem' } : undefined}
				>
					{item.name}
				</span>
			)}
			{!collapsed && typeof badge === 'number' && badge > 0 && badgeStyle && (
				<span
					className="ml-auto inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1.5 text-center text-[11px] font-semibold tabular-nums leading-none"
					style={{
						background: badgeStyle.background,
						color: badgeStyle.color,
						border: badgeStyle.border,
					}}
				>
					{badgeLabel}
				</span>
			)}
		</Link>
	);

	if (collapsed) {
		return (
			<Tooltip title={tooltipTitle} placement="right" arrow wrapperClassName="flex w-full">
				{itemLink}
			</Tooltip>
		);
	}

	return itemLink;
}

type NavSectionProps = {
	title?: string;
	items: NavigationItem[];
	role?: string;
	isActive: (href: string) => boolean;
	badgeMap?: BadgeMap;
	onNavClick?: () => void;
	collapsed?: boolean;
};

const ADMIN_SECTION_STORAGE_KEY = 'sidebar_admin_collapsed';

function prefersReducedMotion() {
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function usePrefersReducedMotion() {
	return useSyncExternalStore(
		(onStoreChange) => {
			const media = window.matchMedia('(prefers-reduced-motion: reduce)');
			media.addEventListener('change', onStoreChange);
			return () => media.removeEventListener('change', onStoreChange);
		},
		prefersReducedMotion,
		() => false,
	);
}

function isNavigationItemActive(pathname: string, href: string) {
	if (href === '/dashboard') {
		return pathname === '/dashboard';
	}

	if (href === '/dashboard/finance') {
		return pathname === href;
	}

	if (href === '/dashboard/settings') {
		return pathname === href || (pathname.startsWith(`${href}/`) && !pathname.startsWith('/dashboard/settings/call-agent'));
	}

	return pathname === href || pathname.startsWith(`${href}/`);
}

function filterNavigationItems(items: NavigationItem[], role?: string) {
	return items.filter(
		(item) =>
			(!item.requiredPermission || hasPermission(role, item.requiredPermission)) &&
			(!item.allowedRoles || (role ? item.allowedRoles.includes(role) : false))
	);
}

function NavSection({ title, items, role, isActive, badgeMap, onNavClick, collapsed }: NavSectionProps) {
	const visibleItems = filterNavigationItems(items, role);
	if (visibleItems.length === 0) return null;

	return (
		<div className={title && !collapsed ? 'mt-4' : undefined}>
			{title && !collapsed && (
				<p className="mb-1 pl-10 pr-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
					{title}
				</p>
			)}
			{title && collapsed && (
				<JXDivider className="!mx-2 !my-2 !border-[var(--border)]" />
			)}
			<ul className="flex flex-col gap-0.5">
				{visibleItems.map((item) => (
					<li key={item.name}>
						<NavItem
							item={item}
							isActive={isActive}
							badge={badgeMap?.[item.href]?.count}
							badgeColor={badgeMap?.[item.href]?.color}
							onNavClick={onNavClick}
							collapsed={collapsed}
						/>
					</li>
				))}
			</ul>
		</div>
	);
}

function CollapsibleAdminSection({
	items,
	role,
	isActive,
	badgeMap,
	onNavClick,
	collapsed,
	onToggleCollapsed,
	isSidebarCollapsed,
	isMobile = false,
}: NavSectionProps & {
	collapsed: boolean;
	onToggleCollapsed: () => void;
	isSidebarCollapsed?: boolean;
	isMobile?: boolean;
}) {
	const visibleItems = filterNavigationItems(items, role);
	const reduceMotion = usePrefersReducedMotion();
	if (visibleItems.length === 0) return null;

	if (isSidebarCollapsed) {
		return (
			<div>
				<JXDivider className="!mx-2 !my-2 !border-[var(--border)]" />
				<ul className="flex flex-col gap-0.5">
					{visibleItems.map((item) => (
						<li key={item.name}>
							<NavItem
								item={item}
								isActive={isActive}
								badge={badgeMap?.[item.href]?.count}
								badgeColor={badgeMap?.[item.href]?.color}
								onNavClick={onNavClick}
								collapsed={true}
							/>
						</li>
					))}
				</ul>
			</div>
		);
	}

	return (
		<div className="mt-4">
			<button
				type="button"
				className="flex min-h-11 w-full items-center justify-between rounded-lg py-1 pl-10 pr-2 text-left transition-colors duration-200 hover:bg-[rgba(var(--text-primary-rgb),0.04)] focus-visible:!outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[rgba(var(--accent-gold-rgb),0.45)] md:min-h-9"
				onClick={onToggleCollapsed}
				aria-expanded={!collapsed}
				aria-controls={isMobile ? 'dashboard-admin-navigation-mobile' : 'dashboard-admin-navigation'}
			>
				<span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
					Admin
				</span>
				<span aria-hidden="true" className="flex h-6 w-6 items-center justify-center text-[var(--text-secondary)]">
					{collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
				</span>
			</button>
			<AnimatePresence initial={false}>
				{!collapsed && (
					<motion.div
						id={isMobile ? 'dashboard-admin-navigation-mobile' : 'dashboard-admin-navigation'}
						initial={{ height: 0, opacity: 0 }}
						animate={{ height: 'auto', opacity: 1 }}
						exit={{ height: 0, opacity: 0 }}
						transition={{ duration: reduceMotion ? 0 : 0.2 }}
						className="overflow-hidden"
					>
						<ul className="flex flex-col gap-0.5">
							{visibleItems.map((item) => (
								<li key={item.name}>
									<NavItem
										item={item}
										isActive={isActive}
										badge={badgeMap?.[item.href]?.count}
										badgeColor={badgeMap?.[item.href]?.color}
										onNavClick={onNavClick}
									/>
								</li>
							))}
						</ul>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	);
}

function SidebarContent({
	pathname,
	session,
	adminCollapsed,
	onToggleAdminCollapsed,
	onNavClick,
	collapsed = false,
	onToggleCollapse,
	isMobile = false,
}: {
	pathname: string;
	session: Session | null;
	adminCollapsed: boolean;
	onToggleAdminCollapsed: () => void;
	onNavClick?: () => void;
	collapsed?: boolean;
	onToggleCollapse?: () => void;
	isMobile?: boolean;
}) {
	type AppUser = Session['user'] & { role?: string };
	const appUser = session?.user as AppUser | undefined;
	const userRole = appUser?.role;
	const userName = appUser?.name || 'User';
	const userImage = appUser?.image || undefined;
	const [navBadges, setNavBadges] = useState<NavBadges | null>(null);

	useEffect(() => {
		let isMounted = true;

		const loadNavBadges = async () => {
			try {
				const response = await fetch('/api/nav-badges');

				if (!response.ok) {
					return;
				}

				const data = (await response.json()) as NavBadges;

				if (isMounted) {
					setNavBadges(data);
				}
			} catch {
				// Gracefully omit badges if this request fails.
			}
		};

		void loadNavBadges();

		return () => {
			isMounted = false;
		};
	}, []);

	const badgeMap: BadgeMap | undefined = navBadges
		? {
				'/dashboard/shipments': { count: navBadges.agingShipments, color: 'warning' },
				'/dashboard/invoices': { count: navBadges.overdueInvoices, color: 'error' },
		  }
		: undefined;

	const isActive = (href: string) => {
		return isNavigationItemActive(pathname, href);
	};

	return (
		<div className="flex h-full flex-col overflow-hidden">
			{/* Mobile Drawer Header */}
			{isMobile && (
				<JXBox
					padding="none"
					border={false}
					className="flex items-center justify-between px-4 py-3 !rounded-none"
					style={{
						borderBottom: '1px solid var(--border)',
						background: 'rgba(var(--panel-rgb), 0.95)',
						fontFamily: 'inherit',
					}}
				>
					<SiteLogo variant="dashboard" className="w-[84px]" priority />
					<JacxiButton
						type="button"
						variant="outline"
						tone="primary"
						onClick={onNavClick}
						aria-label="Close menu"
						style={{ fontFamily: 'inherit' }}
						className="!h-11 !w-11 !min-h-11 !min-w-11 !rounded-lg !border-0 !bg-transparent !p-1.5 !text-[var(--text-secondary)] hover:!bg-[rgba(var(--border-rgb),0.3)] hover:!text-[var(--text-primary)] focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-[rgba(var(--accent-gold-rgb),0.45)] !shadow-none"
					>
						<X className="h-5 w-5" />
					</JacxiButton>
				</JXBox>
			)}

			<nav
				aria-label={isMobile ? 'Mobile workspace' : 'Workspace'}
				className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain scroll-py-3 px-2 py-2 [scrollbar-color:rgba(var(--text-primary-rgb),0.28)_transparent] [scrollbar-width:thin]"
			>
				{/* Main */}
				<NavSection items={mainNavigation} role={userRole} isActive={isActive} onNavClick={onNavClick} collapsed={collapsed} />

				{/* Operations */}
				<NavSection title="Operations" items={shipmentNavigation} role={userRole} isActive={isActive} badgeMap={badgeMap} onNavClick={onNavClick} collapsed={collapsed} />

				{/* Finance */}
				<NavSection title="Finance" items={financeNavigation} role={userRole} isActive={isActive} badgeMap={badgeMap} onNavClick={onNavClick} collapsed={collapsed} />

				{/* Companies & Customers */}
				<NavSection title="Companies & Customers" items={companyNavigation} role={userRole} isActive={isActive} onNavClick={onNavClick} collapsed={collapsed} />

				{/* AI & Documents */}
				<NavSection title="AI & Documents" items={aiDocumentNavigation} role={userRole} isActive={isActive} onNavClick={onNavClick} collapsed={collapsed} />

				{/* Settings */}
				<NavSection title="Settings" items={settingsNavigation} role={userRole} isActive={isActive} onNavClick={onNavClick} collapsed={collapsed} />

				{/* Admin / Internal Section */}
				<CollapsibleAdminSection items={adminNavigation} role={userRole} isActive={isActive} badgeMap={badgeMap} onNavClick={onNavClick} collapsed={adminCollapsed} onToggleCollapsed={onToggleAdminCollapsed} isSidebarCollapsed={collapsed} isMobile={isMobile} />

			</nav>
			{collapsed ? (
				<footer className="flex flex-col items-center gap-1.5 border-t border-[var(--border)] bg-[var(--panel)] p-2">
					<Tooltip title={`${userName} (${userRole || 'user'})`} placement="right">
						<Link
							href="/dashboard/profile"
							onClick={onNavClick}
							aria-label={`${userName}, ${userRole || 'user'}`}
							className="flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-200 hover:bg-[rgba(var(--text-primary-rgb),0.04)] focus-visible:!outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--accent-gold-rgb),0.45)]"
						>
							<JXAvatar
								name={userName}
								src={userImage}
								shape="circle"
								size="sm"
								gradientClass="from-[var(--jx-accent-500)] to-[var(--jx-accent-700)]"
								className="!h-8 !w-8 !text-[0.875rem]"
							/>
						</Link>
					</Tooltip>
					{onToggleCollapse && (
						<Tooltip title="Expand sidebar" placement="right">
							<span className="inline-flex">
								<JacxiButton
									type="button"
									variant="outline"
									tone="primary"
									onClick={onToggleCollapse}
									aria-label="Expand sidebar"
									aria-expanded={false}
									style={{ fontFamily: 'inherit' }}
									className="!h-10 !w-10 !min-h-10 !min-w-10 !rounded-lg !border-0 !bg-transparent !p-1.5 !text-[var(--text-secondary)] hover:!bg-[rgba(var(--accent-gold-rgb),0.1)] hover:!text-[var(--accent-gold-text)] focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-[rgba(var(--accent-gold-rgb),0.45)] !shadow-none"
								>
									<ChevronRight className="h-[18px] w-[18px]" />
								</JacxiButton>
							</span>
						</Tooltip>
					)}
					<Tooltip title="Sign Out" placement="right">
						<span className="inline-flex">
							<JacxiButton
								type="button"
								variant="outline"
								tone="danger"
								onClick={() => signOut({ callbackUrl: '/auth/signin' })}
								aria-label="Sign out"
								style={{ fontFamily: 'inherit' }}
								className="!h-10 !w-10 !min-h-10 !min-w-10 !rounded-lg !border-0 !bg-transparent !p-1.5 !text-[var(--text-secondary)] hover:!bg-[rgba(var(--error-rgb),0.1)] hover:!text-[var(--error)] focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-[rgba(var(--accent-gold-rgb),0.45)] !shadow-none"
							>
								<LogOut className="h-[18px] w-[18px]" />
							</JacxiButton>
						</span>
					</Tooltip>
				</footer>
			) : (
				<footer
					className="border-t border-[var(--border)] bg-[var(--panel)] px-2 py-2"
					style={{ paddingBottom: isMobile ? 'calc(8px + env(safe-area-inset-bottom, 0px))' : undefined }}
				>
					<div className="flex items-center gap-1">
						<Link
							href="/dashboard/profile"
							onClick={onNavClick}
							className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 transition-colors duration-200 hover:bg-[rgba(var(--text-primary-rgb),0.04)] focus-visible:!outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[rgba(var(--accent-gold-rgb),0.45)]"
						>
							<JXAvatar
								name={userName}
								src={userImage}
								shape="circle"
								size="sm"
								gradientClass="from-[var(--jx-accent-500)] to-[var(--jx-accent-700)]"
								className="!h-8 !w-8 !text-[0.875rem]"
							/>
							<span className="min-w-0">
								<span className="block truncate text-[0.875rem] font-semibold leading-5 text-[var(--text-primary)]">
									{userName}
								</span>
								<span className="block truncate text-[0.75rem] capitalize leading-4 text-[var(--text-secondary)]">
									{userRole || 'user'}
								</span>
							</span>
						</Link>
						{onToggleCollapse && (
							<Tooltip title="Collapse sidebar" placement="right">
								<span className="inline-flex shrink-0">
									<JacxiButton
										type="button"
										variant="outline"
										tone="primary"
										onClick={onToggleCollapse}
										aria-label="Collapse sidebar"
										aria-expanded={true}
										style={{ fontFamily: 'inherit' }}
										className="!h-10 !w-10 !min-h-10 !min-w-10 !rounded-lg !border-0 !bg-transparent !p-1.5 !text-[var(--text-secondary)] hover:!bg-[rgba(var(--accent-gold-rgb),0.1)] hover:!text-[var(--text-primary)] focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-[rgba(var(--accent-gold-rgb),0.45)] !shadow-none"
									>
										<ChevronLeft className="h-[18px] w-[18px]" />
									</JacxiButton>
								</span>
							</Tooltip>
						)}
					</div>
					<JXButton
						fullWidth
						size="sm"
						variant="outlined"
						spring
						onClick={() => signOut({ callbackUrl: '/auth/signin' })}
						style={{ fontFamily: 'inherit' }}
						className="!mt-2 !min-h-11 !rounded-lg !border-[var(--border)] !bg-transparent !text-[var(--text-primary)] !font-semibold !normal-case !shadow-none hover:!border-[var(--accent-gold)] hover:!bg-[rgba(var(--accent-gold-rgb),0.08)] focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-[rgba(var(--accent-gold-rgb),0.45)] md:!min-h-10"
					>
						<span className="inline-flex items-center justify-center gap-2">
							<LogOut className="h-4 w-4" aria-hidden="true" />
							Sign Out
						</span>
					</JXButton>
				</footer>
			)}
		</div>
	);
}
