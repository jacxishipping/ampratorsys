"use client";


import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useHydrated } from '@/hooks/useHydrated';
import SiteLogo from '@/components/brand/SiteLogo';
import { Alert, Button as DSButton } from '@/components/design-system';
import { Eye as Visibility, EyeOff as VisibilityOff, Mail as Email, Lock, ArrowRight as ArrowForward, KeyRound as VpnKey, Search } from 'lucide-react';

const INPUT_CLS =
  'min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] py-3 text-base text-[var(--text-primary)] transition-colors placeholder:text-[var(--text-secondary)] hover:border-[var(--text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] disabled:cursor-wait disabled:opacity-60 aria-invalid:border-[var(--error-dark)]';


function SignInPageContent() {
	const hydrated = useHydrated();
	const { t } = useTranslation();
	const router = useRouter();
	const searchParams = useSearchParams();
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState('');
	const [invalidField, setInvalidField] = useState<'email' | 'password' | null>(null);
	const emailRef = useRef<HTMLInputElement>(null);
	const passwordRef = useRef<HTMLInputElement>(null);
	const callbackUrl = searchParams.get('callbackUrl');
	const portalId = searchParams.get('portalId');
	const redirectTarget = callbackUrl || (portalId ? `/portal/${portalId}` : '/dashboard');
	const simpleLoginHref = useMemo(() => {
		const nextSearchParams = new URLSearchParams();
		if (callbackUrl) {
			nextSearchParams.set('callbackUrl', callbackUrl);
		}
		if (portalId) {
			nextSearchParams.set('portalId', portalId);
		}

		return `/auth/simple-login${nextSearchParams.size ? `?${nextSearchParams.toString()}` : ''}`;
	}, [callbackUrl, portalId]);

	// Auto-detect if running inside Telegram Mini App / WebApp
	useEffect(() => {
		const tg = typeof window !== 'undefined' ? (window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp : undefined;
		const hasTgHash = typeof window !== 'undefined' && window.location.hash.includes('tgWebAppData=');
		if (tg?.initData || hasTgHash) {
			const target = callbackUrl || '/dashboard';
			router.replace(`/telegram-app?target=${encodeURIComponent(target)}`);
		}
	}, [callbackUrl, router]);

	const cleanCode = useMemo(() => {
		return email.trim().replace(/[\s\-_]/g, '').toUpperCase();
	}, [email]);

	const isAccessCode = useMemo(() => {
		return cleanCode.length === 8 && /^[A-Z0-9]{8}$/.test(cleanCode);
	}, [cleanCode]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setIsLoading(true);
		setError('');
		setInvalidField(null);

		try {
			// If input looks like an 8-character access code
			if (isAccessCode) {
				const codeResult = await signIn('credentials', {
					loginCode: cleanCode,
					redirect: false,
					callbackUrl: redirectTarget,
				});

				if (codeResult?.ok && !codeResult.error) {
					router.replace(codeResult?.url || redirectTarget);
					router.refresh();
					return;
				} else {
					setError('Invalid login code. Please check your 8-character code and try again.');
					return;
				}
			}

			const trimmedEmail = email.trim();
			if (!trimmedEmail) {
				setError('Please enter your email address or 8-character access code');
				setInvalidField('email');
				emailRef.current?.focus();
				return;
			}

			if (!password) {
				setError('Please enter your password');
				setInvalidField('password');
				passwordRef.current?.focus();
				return;
			}

			// Normalize email to lowercase for consistent matching
			const normalizedEmail = trimmedEmail.toLowerCase();
			
			const result = await signIn('credentials', {
				email: normalizedEmail,
				password,
				redirect: false,
				callbackUrl: redirectTarget,
			});

			if (result?.error || !result?.ok) {
				setError('Invalid email or password');
			} else {
				router.replace(result?.url || redirectTarget);
				router.refresh();
			}
		} catch {
			setError('An error occurred. Please try again.');
		} finally {
			setIsLoading(false);
		}
	};


	return (
		<div className="flex min-h-svh items-center justify-center bg-[var(--background)] px-4 py-8 text-[var(--text-primary)] sm:py-12">
			<div className="w-full max-w-[448px]">
				<div className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-6 sm:p-8">
					<div className="mb-7">
						<div className="mb-6 flex justify-center">
							<SiteLogo variant="dashboard" className="!w-[88px]" priority />
						</div>
						<h1 className="text-3xl font-semibold tracking-tight">{t('auth.signIn')}</h1>
						<p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{t('auth.signInSubtitle')}</p>
					</div>

					{error && (
						<div id="sign-in-error" className="mb-5">
							<Alert severity="error">{error}</Alert>
						</div>
					)}

					<form onSubmit={handleSubmit} noValidate aria-busy={!hydrated || isLoading} className="flex flex-col gap-5">
						<div>
							<label htmlFor="email" className="mb-2 block text-sm font-medium">{t('auth.email')} or access code</label>
							<div className="relative">
								<span aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]">
									{isAccessCode ? <VpnKey size={18} /> : <Email size={18} />}
								</span>
								<input
									ref={emailRef}
									id="email"
									name="username"
									type="text"
									value={email}
									onChange={(e) => { setEmail(e.target.value); setInvalidField(null); setError(''); }}
									required
									disabled={!hydrated || isLoading}
									placeholder="Email or 8-character code"
									autoComplete="username"
									autoCapitalize="none"
									spellCheck={false}
									aria-invalid={invalidField === 'email'}
									aria-describedby={`sign-in-hint${error ? ' sign-in-error' : ''}`}
									className={`${INPUT_CLS} pl-11 pr-3`}
									style={isAccessCode ? { letterSpacing: '0.16em', fontWeight: 600 } : undefined}
								/>
							</div>
							<p id="sign-in-hint" role="status" className={`mt-2 text-xs leading-5 ${isAccessCode ? 'text-[var(--accent-gold-text)]' : 'text-[var(--text-secondary)]'}`}>
								{isAccessCode ? 'Access code detected. No password needed.' : 'Use your email and password, or the code shared by our team.'}
							</p>
						</div>

						{!isAccessCode && (
							<div>
								<label htmlFor="password" className="mb-2 block text-sm font-medium">{t('auth.password')}</label>
								<div className="relative">
									<Lock size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
									<input
										ref={passwordRef}
										id="password"
										name="password"
										type={showPassword ? 'text' : 'password'}
										value={password}
										onChange={(e) => { setPassword(e.target.value); setInvalidField(null); setError(''); }}
										required
										disabled={!hydrated || isLoading}
										placeholder="Enter your password"
										autoComplete="current-password"
										aria-invalid={invalidField === 'password'}
										aria-describedby={error ? 'sign-in-error' : undefined}
										className={`${INPUT_CLS} pl-11 pr-12`}
									/>
									<button
										type="button"
										onClick={() => setShowPassword(!showPassword)}
										aria-label={showPassword ? 'Hide password' : 'Show password'}
										aria-pressed={showPassword}
										disabled={!hydrated || isLoading}
										className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--background)] hover:text-[var(--text-primary)]"
									>
										{showPassword ? <VisibilityOff size={18} /> : <Visibility size={18} />}
									</button>
								</div>
							</div>
						)}

						<DSButton type="submit" size="lg" fullWidth disabled={!hydrated} loading={isLoading} loadingLabel={t('auth.signingIn')} className="!min-h-12 !rounded-xl">
							<span className="inline-flex items-center gap-2">
								{isLoading ? t('auth.signingIn') : isAccessCode ? 'Login with access code' : t('auth.signIn')}
								{!isLoading && <ArrowForward className="h-4 w-4" aria-hidden="true" />}
							</span>
						</DSButton>
					</form>

					<div className="mt-6 border-t border-[var(--border)] pt-5">
						<DSButton href={simpleLoginHref} variant="outline" fullWidth icon={<VpnKey className="h-4 w-4" />} className="!min-h-11 !rounded-xl">
							Login with 8-character code
						</DSButton>
						<p className="mt-4 text-center text-sm leading-relaxed text-[var(--text-secondary)]">
							Need access to a customer portal?{' '}
							<a href="mailto:support@ampratorsys.com" className="inline-flex min-h-11 items-center font-semibold text-[var(--accent-gold-text)] underline-offset-4 hover:underline">Contact the team</a>
						</p>
					</div>
				</div>

				<Link href="/tracking" className="mx-auto mt-4 flex min-h-11 w-fit items-center justify-center gap-2 rounded-lg px-3 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]">
					<Search className="h-4 w-4" aria-hidden="true" />
					Track a shipment
					<ArrowForward className="h-4 w-4" aria-hidden="true" />
				</Link>
			</div>
		</div>
	);
}

// useSearchParams() must sit under a Suspense boundary or static
// prerendering fails (missing-suspense-with-csr-bailout).
export default function SignInPage() {
  return (
    <Suspense fallback={<div aria-busy="true" style={{ minHeight: '50vh' }} />}>
      <SignInPageContent />
    </Suspense>
  );
}
