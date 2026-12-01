'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, MotionConfig, useReducedMotion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Clock, MapPin, Search, Ship, Package, ArrowRight, Camera, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/design-system';
import Header from '@/components/sections/Header';
import Footer from '@/components/sections/Footer';
import TrackingRouteMap from '@/components/tracking/TrackingRouteMap';
import { BarcodeScannerModal } from '@/components/ui/BarcodeScannerModal';
import { sanitizeTrackNumber } from '@/lib/tracking-sanitize';
import { useHydrated } from '@/hooks/useHydrated';

interface TrackingEventEntry {
	id: string;
	status: string;
	statusCode?: string;
	location?: string;
	terminal?: string;
	timestamp?: string;
	actual: boolean;
	description?: string;
}

interface TrackingDetails {
	containerNumber: string;
	isContainerAssigned?: boolean;
	containerType?: string;
	shipmentStatus?: string;
	customerTracking?: {
		currentStageKey: string;
		currentStageLabel: string;
		summary: string;
		progressPercent: number;
		milestones: Array<{
			key: string;
			label: string;
			description: string;
			state: 'pending' | 'current' | 'complete';
			timestamp?: string;
		}>;
	};
	origin?: string;
	destination?: string;
	currentLocation?: string;
	estimatedArrival?: string;
	estimatedDeparture?: string;
	progress?: number | null;
	company?: {
		name?: string;
		url?: string | null;
		scacs?: string[];
	};
	events: TrackingEventEntry[];
}

const normalizeProgress = (value: TrackingDetails['progress']) => {
	if (typeof value !== 'number' || Number.isNaN(value)) return null;
	return Math.min(100, Math.max(0, Math.round(value)));
};

const formatDisplayDate = (value?: string) => {
	if (!value) return null;
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return null;
	return date.toLocaleString(undefined, {
		dateStyle: 'medium',
		timeStyle: 'short',
	});
};

export default function TrackingPage() {
	return (
		<Suspense fallback={<div role="status" className="flex min-h-svh items-center justify-center bg-[var(--background)] text-[var(--text-secondary)]">Loading shipment tracking…</div>}>
			<TrackingPageInner />
		</Suspense>
	);
}

function TrackingPageInner() {
	const hydrated = useHydrated();
	const searchParams = useSearchParams();
	const trackingInputRef = useRef<HTMLInputElement>(null);
	const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
	const reduceMotion = useReducedMotion();
	const initialParam =
		searchParams.get('vin') ||
		searchParams.get('container') ||
		searchParams.get('q') ||
		searchParams.get('trackNumber') ||
		searchParams.get('trackingNumber') ||
		searchParams.get('id') ||
		'';
	const [trackingNumber, setTrackingNumber] = useState(() => initialParam.trim());
	const [trackingDetails, setTrackingDetails] = useState<TrackingDetails | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [scannerOpen, setScannerOpen] = useState(false);
	const [showRouteMap, setShowRouteMap] = useState(false);
	const autoSearchDone = useRef(false);

	useEffect(() => {
		if (!trackingDetails) return;
		resultsHeadingRef.current?.focus({ preventScroll: true });
		resultsHeadingRef.current?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
	}, [trackingDetails, reduceMotion]);

	const handleTrack = useCallback(async (overrideValue?: string) => {
		const raw = (overrideValue ?? trackingNumber).trim();
		const value = sanitizeTrackNumber(raw) || raw;
		if (!value) {
			setErrorMessage('Enter a container or tracking number to continue.');
			setTrackingDetails(null);
			trackingInputRef.current?.focus();
			return;
		}

		setIsLoading(true);
		setErrorMessage(null);
		setTrackingDetails(null);
		setShowRouteMap(false);

		try {
			const response = await fetch('/api/tracking', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ trackNumber: value, needRoute: true }),
			});

			const payload = (await response.json()) as {
				tracking?: TrackingDetails;
				message?: string;
			};

			if (!response.ok) {
				setErrorMessage(payload?.message || 'Unable to fetch tracking information.');
				return;
			}

			const details: TrackingDetails | undefined = payload?.tracking;
			if (!details) {
				setErrorMessage('No tracking data returned for that number.');
				return;
			}

			setTrackingDetails(details);
		} catch (error: unknown) {
			console.error('Tracking error:', error);
			setErrorMessage(error instanceof Error ? error.message : 'Failed to fetch tracking information.');
		} finally {
			setIsLoading(false);
		}
	}, [trackingNumber]);

	useEffect(() => {
		const param =
			searchParams.get('vin') ||
			searchParams.get('container') ||
			searchParams.get('q') ||
			searchParams.get('trackNumber') ||
			searchParams.get('trackingNumber') ||
			searchParams.get('id');

		if (param && !autoSearchDone.current) {
			autoSearchDone.current = true;
			const clean = param.trim();
			setTrackingNumber(clean);
			handleTrack(clean);
		}
	}, [handleTrack, searchParams]);

	// RTL support for Dari (dr) and Pashto (ps) customers, activated via
	// ?lang=ps|dr on the share links we send them. Direction applies while the
	// tracking page is open and resets afterwards so the ops dashboard is
	// unaffected.
	useEffect(() => {
		const langParam = searchParams.get('lang');
		const isRtl = langParam === 'ps' || langParam === 'dr';
		const previousLang = document.documentElement.lang;
		const previousDirection = document.documentElement.dir;
		document.documentElement.lang = langParam || 'en';
		document.documentElement.dir = isRtl ? 'rtl' : 'ltr';

		return () => {
			document.documentElement.lang = previousLang;
			document.documentElement.dir = previousDirection;
		};
	}, [searchParams]);

	const progressValue = normalizeProgress(trackingDetails?.progress);
	const customerMilestones = trackingDetails?.customerTracking?.milestones || [];

	return (
		<MotionConfig reducedMotion="user">
		<div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
			<Header isAuthenticated={false} />

			{/* ── Hero Section ── */}
			<section aria-labelledby="tracking-title" className="px-4 pb-8 pt-28 sm:px-6 sm:pb-10 sm:pt-36 lg:px-8">
				<div className="mx-auto max-w-4xl">
					<h1 id="tracking-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">Track your shipment</h1>
					<p className="mt-3 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">Enter your container or tracking number for real-time updates on your vehicle shipment.</p>
					<div className="mt-7 rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-5 sm:p-7">
						<form onSubmit={(e) => { e.preventDefault(); handleTrack(); }} role="search" aria-label="Container tracking search" aria-busy={!hydrated || isLoading}>
							<label htmlFor="tracking-input" className="mb-2 block text-sm font-medium">Container number, VIN or tracking number</label>
							<div className="flex flex-col gap-3 sm:flex-row">
								<div className="relative min-w-0 flex-1">
									<input ref={trackingInputRef} id="tracking-input" type="text" dir="ltr" value={trackingNumber} onChange={(e) => { setTrackingNumber(e.target.value); setErrorMessage(null); }} placeholder="Enter your tracking number" autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={!hydrated || isLoading} aria-required="true" aria-invalid={Boolean(errorMessage)} aria-describedby={`tracking-hint${errorMessage ? ' tracking-error' : ''}`} className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] py-3 pl-4 pr-14 text-base text-[var(--text-primary)] transition-colors placeholder:text-[var(--text-secondary)] hover:border-[var(--text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] disabled:opacity-60 aria-invalid:border-[var(--error-dark)]" />
									<button type="button" onClick={() => setScannerOpen(true)} disabled={!hydrated || isLoading} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--background)] hover:text-[var(--accent-gold-text)] disabled:opacity-50" title="Scan barcode or QR code" aria-label="Scan barcode or QR code"><Camera className="h-5 w-5" aria-hidden="true" /></button>
								</div>
								<Button type="submit" size="lg" disabled={!hydrated} loading={isLoading} loadingLabel="Tracking…" icon={<Search className="h-4 w-4" />} className="!min-h-12 !rounded-xl sm:shrink-0">{isLoading ? 'Tracking…' : 'Track shipment'}</Button>
							</div>
							<p id="tracking-hint" className="mt-3 text-xs leading-5 text-[var(--text-secondary)]">Find the number in your booking confirmation or shipping documents, or scan a barcode or QR code.</p>
						</form>
						{errorMessage && <div id="tracking-error" role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-[rgba(var(--error-rgb),0.3)] bg-[rgba(var(--error-rgb),0.08)] px-4 py-3 text-sm text-[var(--error-dark)]"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span>{errorMessage}</span></div>}
					</div>
				</div>
			</section>

			{/* ── Results ── */}
			<div className="mx-auto max-w-4xl space-y-8 px-4 pb-12 sm:px-6 lg:px-8">
				{isLoading && <div role="status" className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-6"><p className="flex items-center gap-2 text-sm text-[var(--text-secondary)]"><LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Looking up your shipment…</p><div aria-hidden="true" className="mt-5 grid animate-pulse grid-cols-2 gap-4 motion-reduce:animate-none sm:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-16 rounded-lg bg-[var(--background)]" />)}</div></div>}

				{/* Empty state */}
				{!trackingDetails && !isLoading && (
					<div className="flex flex-col items-start gap-4 border-t border-[var(--border)] py-7 sm:flex-row">
						<Ship className="mt-1 h-6 w-6 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
						<div>
							<h2 className="text-base font-semibold">Need your tracking number?</h2>
							<p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
								Your container number is found in your booking confirmation email or shipping documents.
							</p>
							<p className="mt-2 text-sm text-[var(--text-secondary)]">
								Need help?{' '}
								<a href="mailto:support@ampratorsys.com" className="inline-flex min-h-11 items-center font-semibold text-[var(--accent-gold-text)] underline-offset-4 hover:underline">Contact our team</a>
							</p>
						</div>
					</div>
				)}

				{/* Tracking Results */}
				{trackingDetails && (
					<div className="space-y-6">
						<h2 ref={resultsHeadingRef} tabIndex={-1} className="scroll-mt-24 text-xl font-semibold">Shipment status</h2>

						{/* Container Details Card */}
						<section aria-label="Container details" className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-5 sm:p-7">
								<dl className="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
									<div>
										<dt className="mb-2 text-xs font-medium text-[var(--text-secondary)]">Container</dt>
										<dd className="break-all font-mono text-lg font-semibold">{trackingDetails.containerNumber}</dd>
										{trackingDetails.company?.name && (
											<dd className="mt-1 text-xs text-[var(--text-secondary)]">Carrier: {trackingDetails.company.name}</dd>
										)}
									</div>
									<div>
										<dt className="mb-2 text-xs font-medium text-[var(--text-secondary)]">Status</dt>
										<dd className="inline-flex items-center gap-2 rounded-full bg-[rgba(var(--accent-gold-rgb),0.12)] px-3 py-1.5 text-sm font-semibold text-[var(--accent-gold-text)]">
											<Package className="h-4 w-4 shrink-0" aria-hidden="true" />
											{trackingDetails.customerTracking?.currentStageLabel || trackingDetails.shipmentStatus || 'In Transit'}
										</dd>
										{trackingDetails.customerTracking?.summary && (
										<dd className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{trackingDetails.customerTracking.summary}</dd>
										)}
									</div>
									<div>
										<dt className="mb-2 text-xs font-medium text-[var(--text-secondary)]">Current location</dt>
										<dd className="text-sm font-medium">{trackingDetails.currentLocation || '—'}</dd>
									</div>
									<div>
										<dt className="mb-2 text-xs font-medium text-[var(--text-secondary)]">Est. arrival</dt>
										<dd className="text-sm font-medium tabular-nums">{formatDisplayDate(trackingDetails.estimatedArrival) || '—'}</dd>
									</div>
								</dl>

								<dl className="grid grid-cols-1 gap-6 border-t border-[var(--border)] pt-6 sm:grid-cols-3">
									{[
										{ label: 'Origin', value: trackingDetails.origin },
										{ label: 'Destination', value: trackingDetails.destination },
										{ label: 'Container type', value: trackingDetails.containerType },
									].map(({ label, value }) => (
										<div key={label}>
											<dt className="mb-2 text-xs font-medium text-[var(--text-secondary)]">{label}</dt>
											<dd className="text-sm font-medium">{value || '—'}</dd>
										</div>
									))}
								</dl>
						</section>

						{/* Interactive Route Map Toggle */}
						{trackingDetails.customerTracking && (
							<div className="flex justify-end">
								<Button variant="outline"
									onClick={() => setShowRouteMap((prev) => !prev)}
									aria-expanded={showRouteMap}
									aria-controls="tracking-route-map"
									className="!min-h-11 !rounded-xl"
								>
									<Ship className="w-4 h-4" />
									<span>{showRouteMap ? 'Hide Route Map' : 'View Interactive Route Map'}</span>
								</Button>
							</div>
						)}

						{/* Route Map (Only on demand) */}
						{trackingDetails.customerTracking && showRouteMap && (
							<motion.div
								id="tracking-route-map"
								initial={{ opacity: 0, scale: 0.97 }}
								animate={{ opacity: 1, scale: 1 }}
								transition={{ duration: 0.4 }}
								className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-2"
							>
								<TrackingRouteMap
									progressPercent={trackingDetails.customerTracking.progressPercent || progressValue || 0}
									origin={trackingDetails.origin || 'USA'}
									destination={trackingDetails.destination || 'Herat'}
									containerNumber={trackingDetails.containerNumber}
									estimatedArrival={trackingDetails.estimatedArrival}
								/>
							</motion.div>
						)}

						{/* Milestones */}
						<section aria-labelledby="milestones-title">
							<h2 id="milestones-title" className="mb-4 text-xl font-semibold">Shipment milestones</h2>

							<ol className="space-y-3">
								{customerMilestones.length === 0 && (
									<li className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] px-5 py-6 text-sm text-[var(--text-secondary)]">
										No shipment milestones available yet.
									</li>
								)}
								{customerMilestones.map((milestone) => {
									const Icon = milestone.state === 'complete'
										? CheckCircle2
										: milestone.state === 'current'
										? Package
										: Clock;
									const isComplete = milestone.state === 'complete';
									const isCurrent = milestone.state === 'current';
									return (
										<li
											key={milestone.key}
											aria-current={isCurrent ? 'step' : undefined}
											className={`rounded-2xl border p-5 sm:p-6 ${
												isCurrent
													? 'border-[var(--accent-gold)] bg-[rgba(var(--accent-gold-rgb),0.06)]'
													: 'border-[var(--border)] bg-[var(--panel)]'
											}`}
										>
											<div className="relative z-10 flex flex-col gap-3">
												<div className="flex flex-wrap items-center gap-3">
													<div className={`flex h-10 w-10 items-center justify-center rounded-xl flex-shrink-0 ${
														isComplete ? 'bg-[rgba(var(--success-rgb),0.12)]'
														: isCurrent ? 'bg-[rgba(var(--accent-gold-rgb),0.12)]'
														: 'bg-[var(--background)]'
													}`}>
														<Icon className={`w-5 h-5 ${
															isComplete ? 'text-[var(--success-dark)]'
															: isCurrent ? 'text-[var(--accent-gold-text)]'
															: 'text-[var(--text-secondary)]'
														}`} aria-hidden="true" />
													</div>
													<div className="flex-1 min-w-0">
														<h3 className="text-base font-semibold"><span className="sr-only">{isComplete ? 'Completed: ' : isCurrent ? 'Current: ' : 'Pending: '}</span>{milestone.label}</h3>
														{isCurrent && (
															<span className="mt-0.5 inline-flex items-center text-xs font-medium text-[var(--accent-gold-text)]">
																Active
															</span>
														)}
													</div>
													<div className="w-full pl-[52px] sm:w-auto sm:pl-0 sm:text-right">
														<p className="text-xs tabular-nums text-[var(--text-secondary)]">
															{formatDisplayDate(milestone.timestamp) || (milestone.state === 'pending' ? 'Pending' : 'Updated')}
														</p>
													</div>
												</div>
												<p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:pl-[52px]">{milestone.description}</p>
												{isCurrent && trackingDetails.currentLocation && (
													<p className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-gold-text)] sm:pl-[52px]">
														<MapPin className="w-4 h-4" />
														{trackingDetails.currentLocation}
													</p>
												)}
											</div>
										</li>
									);
								})}
							</ol>
						</section>

						{/* CTA strip */}
						<div className="border-t border-[var(--border)] pt-6">
							<div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
								<div>
									<h2 className="text-base font-semibold">Need help with your shipment?</h2>
									<p className="mt-1 text-sm text-[var(--text-secondary)]">Our team is available to assist you at every step.</p>
								</div>
								<a
									href="mailto:support@ampratorsys.com"
									className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--panel)] px-5 text-sm font-medium transition-colors hover:border-[var(--accent-gold)]"
								>
									Contact us
									<ArrowRight className="h-4 w-4" aria-hidden="true" />
								</a>
							</div>
						</div>
					</div>
				)}
			</div>

			<Footer compact />

			<BarcodeScannerModal
				open={scannerOpen}
				onClose={() => setScannerOpen(false)}
				onScan={(scanned) => {
					setScannerOpen(false);
					setTrackingNumber(scanned);
					handleTrack(scanned);
				}}
				title="Scan Shipment or Container QR Code"
				description="Align vehicle VIN barcode, thermal yard sticker, or container QR code within the frame"
			/>
		</div>
		</MotionConfig>
	);
}

