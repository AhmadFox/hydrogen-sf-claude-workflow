import {Suspense, useState, useEffect, useRef} from 'react';
import {
  useLocation,
  useNavigate,
  useMatches,
  Await,
  useAsyncValue,
  type FetcherWithComponents,
} from 'react-router';
import {CartForm, useOptimisticCart} from '@shopify/hydrogen';
import {Button} from 'konsta/react';
import {motion} from 'framer-motion';
import {ArrowLeftIcon, CheckIcon} from '@heroicons/react/24/outline';
import {AdjustmentsHorizontalIcon} from '@heroicons/react/24/solid';
import {useAside} from '~/components/Aside';
import {CartFabButton} from '~/components/CartFabButton';
import type {CartApiQueryFragment} from 'storefrontapi.generated';

// ─── Route Guard ──────────────────────────────────────────────────────────────

const FLOATING_ROUTES = /\/(collections|products)\/.+/;

function isFloatingRoute(pathname: string): boolean {
  return FLOATING_ROUTES.test(pathname);
}

function isProductRoute(pathname: string): boolean {
  return /\/products\/.+/.test(pathname);
}

// ─── Variant resolver ─────────────────────────────────────────────────────────

/**
 * Reads the selected variant GID from whichever active route exposes
 * `product.selectedOrFirstAvailableVariant.id` in its loader data.
 *
 * Hydrogen stores selected options as `?Color=Blue&Size=Small` — there is
 * NO `?variant=GID` param, so `useSearchParams` always returns null.
 * Reading directly from the matched route's loader data is the only reliable
 * way to get the merchandiseId without prop-drilling.
 */
function useSelectedVariantId(): string | null {
  const matches = useMatches();
  for (const match of matches) {
    const data = match.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object') continue;
    const product = (
      data as {
        product?: {selectedOrFirstAvailableVariant?: {id?: string}};
      }
    ).product;
    if (product?.selectedOrFirstAvailableVariant?.id) {
      return product.selectedOrFirstAvailableVariant.id;
    }
  }
  return null;
}

// ─── Cart wheel animation ─────────────────────────────────────────────────────

const cartHidden = {x: -110, scale: 0.05, rotate: -180, opacity: 0} as const;
const cartVisible = {x: 0, scale: 1, rotate: 0, opacity: 1} as const;
const cartSpring = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 22,
  mass: 0.7,
};

// ─── Animated Cart Fab (async inner layer) ────────────────────────────────────

function CartFabAnimated() {
  const originalCart = useAsyncValue() as CartApiQueryFragment | null;
  const cartData = useOptimisticCart(originalCart);
  const {open} = useAside();
  const count = cartData?.totalQuantity ?? 0;

  return (
    <motion.div
      initial={false}
      animate={count === 0 ? cartHidden : cartVisible}
      transition={cartSpring}
      style={{pointerEvents: count === 0 ? 'none' : 'auto'}}
    >
      <CartFabButton count={count} onClick={() => open('cart')} />
    </motion.div>
  );
}

function CartFabPlaceholder() {
  return (
    <div
      style={{
        transform: `translateX(${cartHidden.x}px) scale(${cartHidden.scale}) rotate(${cartHidden.rotate}deg)`,
        opacity: cartHidden.opacity,
        pointerEvents: 'none',
      }}
    >
      <CartFabButton count={0} />
    </div>
  );
}

// ─── Add to Cart Button — animated label ──────────────────────────────────────

/** Three sequential label phases for the button. */
type CartBtnState = 'idle' | 'adding' | 'added';

/**
 * Tape-reel Y offsets (px).
 * Each label row is 28 px tall (h-7 = 1.75 rem at 16 px base).
 * Animating the column by -28 px / -56 px reveals the correct row.
 */
const TAPE_Y: Record<CartBtnState, number> = {
  idle: 0,
  adding: -28,
  added: -56,
};

/** Spring used for all forward label transitions (idle → adding → added). */
const labelSpring = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 38,
  mass: 0.8,
};

/**
 * 3-phase state machine driven by `CartForm`'s live fetcher state.
 *
 * `idle` → `adding` (fetcher busy) → `added` (1.5 s flash) → `idle`
 *
 * Must be called inside a real React component (not a render-prop callback).
 */
function useCartBtnState(
  fetcherState: FetcherWithComponents<unknown>['state'],
): CartBtnState {
  const [state, setState] = useState<CartBtnState>('idle');
  const prevRef = useRef(fetcherState);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = fetcherState;

    if (fetcherState !== 'idle') {
      setState('adding');
    } else if (prev !== 'idle') {
      setState('added');
      const t = setTimeout(() => setState('idle'), 1500);
      return () => clearTimeout(t);
    }
  }, [fetcherState]);

  return state;
}

/**
 * Inner button — plain `<button type="submit">` so it reliably submits
 * the surrounding CartForm without Konsta interference.
 *
 * ## Tape-reel animation
 * Three label rows stacked in one `motion.div` (84 px total).
 * A 28 px clipping window reveals one row at a time:
 * - y =   0 px → "Add to Cart"
 * - y = -28 px → "Adding Item..."
 * - y = -56 px → "Added to Cart" ✓
 *
 * Forward transitions spring (slot-machine feel).
 * The `added → idle` reset snaps instantly — no reverse scroll.
 */
function AddToCartButtonContent({
  fetcherState,
  disabled,
}: {
  fetcherState: FetcherWithComponents<unknown>['state'];
  disabled: boolean;
}) {
  const btnState = useCartBtnState(fetcherState);

  const prevBtnRef = useRef<CartBtnState>(btnState);
  const isSnapBack = prevBtnRef.current === 'added' && btnState === 'idle';
  useEffect(() => {
    prevBtnRef.current = btnState;
  });

  const isAdded = btnState === 'added';
  const isBusy = fetcherState !== 'idle';

  return (
    <button
      type="submit"
      disabled={disabled || isBusy}
      aria-label={
        btnState === 'idle'
          ? 'Add to Cart'
          : btnState === 'adding'
            ? 'Adding Item...'
            : 'Added to Cart'
      }
      className="rounded-full px-7 font-semibold text-white shadow-lg flex-none h-14 overflow-hidden"
      style={{
        backgroundColor: isAdded ? '#22c55e' : 'var(--k-color-primary)',
        transition: 'background-color 0.35s ease',
        opacity: disabled ? 0.55 : 1,
        cursor: disabled || isBusy ? 'not-allowed' : 'pointer',
        minWidth: '11rem',
      }}
    >
      {/* 28 px clipping window */}
      <div className="overflow-hidden" style={{height: '1.75rem'}}>
        <motion.div
          className="flex flex-col"
          animate={{y: TAPE_Y[btnState]}}
          transition={isSnapBack ? {duration: 0} : labelSpring}
        >
          {/* Row 0 — idle */}
          <div className="h-7 flex items-center justify-center whitespace-nowrap">
            Add to Cart
          </div>
          {/* Row 1 — adding */}
          <div className="h-7 flex items-center justify-center whitespace-nowrap">
            Adding Item...
          </div>
          {/* Row 2 — added */}
          <div className="h-7 flex items-center justify-center gap-1.5 whitespace-nowrap">
            <CheckIcon className="size-5 flex-none" aria-hidden="true" />
            Added to Cart
          </div>
        </motion.div>
      </div>
    </button>
  );
}

/**
 * Add-to-cart form.
 *
 * ## Variant resolution
 * Uses `useSelectedVariantId()` which reads from the active product route's
 * loader data (`product.selectedOrFirstAvailableVariant.id`). This is the
 * only reliable source — Hydrogen stores option selections as `?Color=Blue`,
 * NOT `?variant=GID`, so `useSearchParams` always returns null.
 *
 * ## CartForm render-prop
 * Children-as-function exposes the live `fetcher` so `AddToCartButtonContent`
 * can drive the 3-phase animated label (hooks run inside the component, not
 * inside the render-prop callback).
 */
function AddToCartButton() {
  const variantId = useSelectedVariantId();

  return (
    <CartForm
      route="/cart"
      action={CartForm.ACTIONS.LinesAdd}
      inputs={{
        lines: variantId ? [{merchandiseId: variantId, quantity: 1}] : [],
      }}
    >
      {(fetcher: FetcherWithComponents<unknown>) => (
        <>
          <input
            type="hidden"
            name="analytics"
            value={JSON.stringify({variantId})}
          />
          <AddToCartButtonContent
            fetcherState={fetcher.state}
            disabled={!variantId}
          />
        </>
      )}
    </CartForm>
  );
}

// ─── ToolbarFloating Props ────────────────────────────────────────────────────

interface ToolbarFloatingProps {
  cart: Promise<CartApiQueryFragment | null>;
}

// ─── ToolbarFloating Component ────────────────────────────────────────────────

/**
 * Floating action toolbar shown only on collection and product pages.
 *
 * ## Layout
 * `[← Back]  [Filter | Add to Cart (flex-1)]  [Cart FAB]`
 *
 * The center section is `flex-1` so it always fills the space between the two
 * circular buttons — previously it collapsed to 0 width.
 *
 * ## Add to Cart (product pages)
 * - Reads selected variant from `?variant=` URL param (Hydrogen-managed).
 * - Shows animated label tape: Add to Cart → Adding Item... → Added to Cart ✓.
 * - Button background transitions from primary → green on success.
 *
 * ## Cart FAB
 * Shared `CartFabButton`. Hides behind center button when cart is empty
 * (scale 0.05, rotate -180°); springs into view on first add (wheel-spin).
 */
export function ToolbarFloating({cart}: ToolbarFloatingProps) {
  const {pathname} = useLocation();
  const navigate = useNavigate();
  const onProductPage = isProductRoute(pathname);

  if (!isFloatingRoute(pathname)) return null;

  return (
    <div
      className="fixed bottom-0 w-full z-30 flex justify-center px-4"
      style={{
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
        paddingTop: '0.25rem',
      }}
    >
      {/*
       * Frosted-glass layer — absolutely fills the wrapper.
       * Mask fades blur from transparent (top) → fully opaque (bottom),
       * matching the native iOS toolbar vibrancy effect used by Konsta.
       */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(255, 255, 255, 0.82)',
          backdropFilter: 'saturate(180%) blur(20px)',
          WebkitBackdropFilter: 'saturate(180%) blur(20px)',
          maskImage:
            'linear-gradient(to bottom, transparent 0%, black 45%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent 0%, black 45%)',
          pointerEvents: 'none',
        }}
      />

      {/* Buttons sit above the blur layer */}
      <div className="relative flex items-center gap-2 pb-3 overflow-visible max-w-lg">
        {/* ── Back Circle ───────────────────────────────────────────────── */}
        <button
          type="button"
          onClick={() => void navigate(-1)}
          aria-label="Go back"
          className="size-14 rounded-full bg-white dark:bg-gray-800 shadow-lg flex items-center justify-center flex-none"
        >
          <ArrowLeftIcon
            className="size-6 text-gray-700 dark:text-gray-200"
            aria-hidden="true"
          />
        </button>

        {/* ── Center ───────────────────────────────────────────────────── */}
        {onProductPage ? (
          <AddToCartButton />
        ) : (
          <Button
            raised
            rounded
            clear
            large
            className="gap-1.5! px-4! bg-white!"
            aria-label="Filter"
          >
            <AdjustmentsHorizontalIcon className="size-5" aria-hidden="true" />
            Filter
          </Button>
        )}

        {/*
         * ── Cart FAB ───────────────────────────────────────────────────
         * Always in DOM — flex layout never shifts. Transforms alone hide it.
         */}
        <Suspense fallback={<CartFabPlaceholder />}>
          <Await resolve={cart} errorElement={<CartFabPlaceholder />}>
            <CartFabAnimated />
          </Await>
        </Suspense>
      </div>
    </div>
  );
}
