import {Suspense, useState, useEffect} from 'react';
import {useLocation, Await, useAsyncValue} from 'react-router';
import {useOptimisticCart} from '@shopify/hydrogen';
import {type Variants, motion} from 'framer-motion';
import type {CartApiQueryFragment} from 'storefrontapi.generated';
import {CartFabButton} from '~/components/CartFabButton';

// ─── Constants ────────────────────────────────────────────────────────────────

const TOOLBAR_HEIGHT = 68;
const MARGIN = 8;

// ─── Detail-Route Patterns (mirrors ToolBar) ─────────────────────────────────

const ALWAYS_HIDDEN_PATTERNS: RegExp[] = [
  /\/collections\/[^/]+/,
  /\/products\/[^/]+/,
  /\/offers\/[^/]+/,
];

function isDetailRoute(pathname: string): boolean {
  return ALWAYS_HIDDEN_PATTERNS.some((p) => p.test(pathname));
}

/**
 * Routes where `ToolbarFloating` is active and provides its own cart button.
 * On these pages CartFlouid must be completely removed to avoid duplication.
 * Covers both collection pages (Filter button) and product pages (Add to Cart button).
 */
const FLOATING_TOOLBAR_ROUTES = /\/(collections|products)\/.+/;

// ─── FAB Position Variants ────────────────────────────────────────────────────

const fabVariants: Variants = {
  toolbarUp: {
    y: 0,
    transition: {type: 'tween' as const, duration: 0.3, ease: 'easeOut' as const},
  },
  toolbarDown: {
    y: TOOLBAR_HEIGHT,
    transition: {type: 'tween' as const, duration: 0.25, ease: 'easeIn' as const},
  },
};

// ─── Cart Count (inner async layer) ──────────────────────────────────────────

/**
 * Reads the resolved cart from `Await` and feeds live quantity to `CartFabButton`.
 * `useOptimisticCart` gives instant updates before the server confirms.
 */
function FabWithCount() {
  const originalCart = useAsyncValue() as CartApiQueryFragment | null;
  const cart = useOptimisticCart(originalCart);
  return <CartFabButton count={cart?.totalQuantity ?? 0} />;
}

// ─── CartFlouid Component ─────────────────────────────────────────────────────

interface CartFlouidProps {
  /** Deferred cart promise from the root loader — used to derive item count. */
  cart: Promise<CartApiQueryFragment | null>;
}

/**
 * Floating cart action button — always visible at the bottom-right of the screen.
 *
 * ## Count display
 * The cart quantity is shown inside the solid bag body with a wheel flip
 * animation (slot-machine style). Hidden when the cart is empty.
 *
 * ## Position behaviour
 * - Toolbar visible → FAB sits `MARGIN` px above the toolbar.
 * - Toolbar hidden  → FAB slides down by `TOOLBAR_HEIGHT` px, resting just
 *   above the safe-area — always reachable.
 *
 * ## Scroll detection
 * Self-contained — mirrors ToolBar's scroll thresholds exactly, no context lag.
 */
export function CartFlouid({cart}: CartFlouidProps) {
  const {pathname} = useLocation();
  const [scrollHidden, setScrollHidden] = useState(false);
  const detailRoute = isDetailRoute(pathname);
  // ToolbarFloating provides its own cart button on collection/product pages —
  // completely unmount this FAB to avoid having two cart buttons at once.
  const isFloatingActive = FLOATING_TOOLBAR_ROUTES.test(pathname);

  useEffect(() => {
    if (!detailRoute) setScrollHidden(false);
  }, [pathname, detailRoute]);

  // Capture-phase listener — mirrors ToolBar's detection exactly,
  // works with Konsta's inner Page scroll container.
  useEffect(() => {
    if (detailRoute) return;

    let lastY = 0;

    const onScroll = (e: Event) => {
      const el = e.target as Element;
      const y = el.scrollTop > 0 ? el.scrollTop : window.scrollY;

      if (y > lastY && y > 60) setScrollHidden(true);
      else if (y < lastY) setScrollHidden(false);

      lastY = y;
    };

    document.addEventListener('scroll', onScroll, {capture: true, passive: true});
    return () =>
      document.removeEventListener('scroll', onScroll, {capture: true});
  }, [detailRoute]);

  const isToolbarHidden = detailRoute || scrollHidden;

  // ToolbarFloating owns the cart button on collection/product pages
  if (isFloatingActive) return null;

  return (
    <motion.div
      className="fixed right-4 z-30"
      initial="toolbarUp"
      variants={fabVariants}
      animate={isToolbarHidden ? 'toolbarDown' : 'toolbarUp'}
      style={{
        bottom: `calc(${TOOLBAR_HEIGHT + MARGIN}px + env(safe-area-inset-bottom, 0px))`,
      }}
    >
      <Suspense fallback={<CartFabButton count={0} />}>
        <Await resolve={cart} errorElement={<CartFabButton count={0} />}>
          <FabWithCount />
        </Await>
      </Suspense>
    </motion.div>
  );
}
