"use client";

import {
  cloneElement,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
} from 'react';
import { createPortal } from 'react-dom';
import { JXBox } from '@jacxishippingorg/jx-ui-react';

/**
 * Tooltip Component — Jacxi implementation (NOT JXTooltip).
 *
 * Verified against the installed JXUI 3.0.0 bundle: `JXTooltip` is a rich
 * telemetry card (fixed dark slate-900, w-72, click-toggle, no placement
 * or delay props), not a plain hover label. It cannot serve as a
 * drop-in MUI Tooltip replacement, so this wrapper is a small custom
 * tooltip: hover/focus with an enter delay, gold-bordered Jacxi panel,
 * keyboard-accessible (focus shows it, Escape hides it).
 */
export type TooltipPlacement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end'
  | 'right'
  | 'right-start'
  | 'right-end';

export interface TooltipProps {
  title: string | ReactElement;
  children: ReactElement;
  placement?: TooltipPlacement;
  arrow?: boolean;
  delay?: number;
  className?: string;
  /** Extra classes on the positioning wrapper span (e.g. `w-full`). */
  wrapperClassName?: string;
}

function tooltipPosition(placement: TooltipPlacement, rect: DOMRect): CSSProperties {
  const gap = 8;
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  switch (placement) {
    case 'top':
      return { top: rect.top - gap, left: centerX, transform: 'translate(-50%, -100%)' };
    case 'top-start':
      return { top: rect.top - gap, left: rect.left, transform: 'translateY(-100%)' };
    case 'top-end':
      return { top: rect.top - gap, left: rect.right, transform: 'translate(-100%, -100%)' };
    case 'bottom':
      return { top: rect.bottom + gap, left: centerX, transform: 'translateX(-50%)' };
    case 'bottom-start':
      return { top: rect.bottom + gap, left: rect.left };
    case 'bottom-end':
      return { top: rect.bottom + gap, left: rect.right, transform: 'translateX(-100%)' };
    case 'left':
      return { top: centerY, left: rect.left - gap, transform: 'translate(-100%, -50%)' };
    case 'left-start':
      return { top: rect.top, left: rect.left - gap, transform: 'translateX(-100%)' };
    case 'left-end':
      return { top: rect.bottom, left: rect.left - gap, transform: 'translate(-100%, -100%)' };
    case 'right':
      return { top: centerY, left: rect.right + gap, transform: 'translateY(-50%)' };
    case 'right-start':
      return { top: rect.top, left: rect.right + gap };
    case 'right-end':
      return { top: rect.bottom, left: rect.right + gap, transform: 'translateY(-100%)' };
  }
}

const arrowClasses: Record<TooltipPlacement, string> = {
  top: 'top-full left-1/2 -translate-x-1/2 -mt-[5px]',
  'top-start': 'top-full left-3 -mt-[5px]',
  'top-end': 'top-full right-3 -mt-[5px]',
  bottom: 'bottom-full left-1/2 -translate-x-1/2 -mb-[5px]',
  'bottom-start': 'bottom-full left-3 -mb-[5px]',
  'bottom-end': 'bottom-full right-3 -mb-[5px]',
  left: 'left-full top-1/2 -translate-y-1/2 -ml-[5px]',
  'left-start': 'left-full top-3 -ml-[5px]',
  'left-end': 'left-full bottom-3 -ml-[5px]',
  right: 'right-full top-1/2 -translate-y-1/2 -mr-[5px]',
  'right-start': 'right-full top-3 -mr-[5px]',
  'right-end': 'right-full bottom-3 -mr-[5px]',
};

export default function Tooltip({
  title,
  children,
  placement = 'top',
  arrow = true,
  delay = 200,
  className,
  wrapperClassName,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (showTimer.current) clearTimeout(showTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (!visible) return;

    const update = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      setAnchorRect(anchor.getBoundingClientRect());
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [visible]);

  const show = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    showTimer.current = setTimeout(() => setVisible(true), delay);
  };

  const hide = () => {
    if (showTimer.current) clearTimeout(showTimer.current);
    hideTimer.current = setTimeout(() => setVisible(false), 80);
  };

  const hideNow = () => {
    if (showTimer.current) clearTimeout(showTimer.current);
    setVisible(false);
  };

  const child = isValidElement(children)
    ? cloneElement(children, {
        onMouseEnter: (e: React.MouseEvent) => {
          (children.props as { onMouseEnter?: (e: React.MouseEvent) => void })
            .onMouseEnter?.(e);
          show();
        },
        onMouseLeave: (e: React.MouseEvent) => {
          (children.props as { onMouseLeave?: (e: React.MouseEvent) => void })
            .onMouseLeave?.(e);
          hide();
        },
        onFocus: (e: React.FocusEvent) => {
          (children.props as { onFocus?: (e: React.FocusEvent) => void })
            .onFocus?.(e);
          show();
        },
        onBlur: (e: React.FocusEvent) => {
          (children.props as { onBlur?: (e: React.FocusEvent) => void })
            .onBlur?.(e);
          hide();
        },
        onKeyDown: (e: React.KeyboardEvent) => {
          (children.props as { onKeyDown?: (e: React.KeyboardEvent) => void })
            .onKeyDown?.(e);
          if (e.key === 'Escape') hideNow();
        },
      } as Partial<unknown>)
    : children;

  const tooltip =
    visible && anchorRect
      ? createPortal(
          <span
            role="tooltip"
            className={[
              'pointer-events-none fixed z-[1060] max-w-[300px] whitespace-normal rounded-lg border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-[0.8125rem] font-medium leading-[1.5] text-[var(--text-primary)] shadow-[0_8px_24px_rgba(var(--text-primary-rgb),0.08)]',
              className,
            ]
              .filter(Boolean)
              .join(' ')}
            style={tooltipPosition(placement, anchorRect)}
          >
            {title}
            {arrow && (
              <span
                aria-hidden="true"
                className={[
                  'absolute h-2.5 w-2.5 rotate-45 border-[var(--border)] bg-[var(--panel)]',
                  arrowClasses[placement],
                ].join(' ')}
                style={{
                  borderTopWidth: placement.startsWith('top') || placement.startsWith('right') ? 0 : undefined,
                  borderLeftWidth: placement.startsWith('top') || placement.startsWith('left') ? 0 : undefined,
                  borderBottomWidth: placement.startsWith('bottom') || placement.startsWith('left') ? 0 : undefined,
                  borderRightWidth: placement.startsWith('bottom') || placement.startsWith('right') ? 0 : undefined,
                }}
              />
            )}
          </span>,
          document.body,
        )
      : null;

  return (
    <span
      ref={anchorRef}
      className={['relative inline-flex', wrapperClassName].filter(Boolean).join(' ')}
      onMouseEnter={show}
      onMouseLeave={hide}
    >
      {child}
      {tooltip}
    </span>
  );
}

// Info Tooltip (with icon)
export function InfoTooltip({
  content,
  placement = 'top',
}: {
  content: string;
  placement?: TooltipProps['placement'];
}) {
  return (
    <Tooltip title={content} placement={placement}>
      <JXBox
        component="span"
        padding="none"
        border={false}
        className="ml-0.5 inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full bg-[rgba(var(--info-rgb),0.15)] text-[0.7rem] font-bold text-[var(--info)] hover:bg-[rgba(var(--info-rgb),0.25)] !rounded-full"
        style={{ fontFamily: 'inherit' }}
      >
        ?
      </JXBox>
    </Tooltip>
  );
}
