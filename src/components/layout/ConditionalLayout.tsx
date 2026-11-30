"use client";

export default function ConditionalLayout({ children }: { children: React.ReactNode }) {
	return (
		<>
			{/* Skip link: keyboard users jump straight to main content (WCAG 2.2). */}
			<a href="#main-content" className="skip-link">Skip to main content</a>
			<main id="main-content" className="flex-1" tabIndex={-1}>
				{children}
			</main>
		</>
	);
}

