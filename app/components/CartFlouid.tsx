import {Suspense, useState, useEffect, useRef} from 'react';
import {useLocation, Await, useAsyncValue} from 'react-router';
import {useOptimisticCart} from '@shopify/hydrogen';
import {
  type Variants,
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
} from 'framer-motion';
import {Fab} from 'konsta/react';
import type {CartApiQueryFragment} from 'storefrontapi.generated';

// ─── Custom Cart Icon SVG ─────────────────────────────────────────────────────

/**
 * Custom shopping cart SVG icon.
 * Uses `fill="currentColor"` so it inherits the parent's text colour — white
 * inside a Konsta primary Fab, or any colour when used standalone.
 */
function ShopCartIcon({className}: {className?: string}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 21.488 22.301"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M15.9,20.426A1.875,1.875,0,1,1,17.774,22.3,1.875,1.875,0,0,1,15.9,20.426Zm-9.95,0A1.875,1.875,0,1,1,7.826,22.3,1.876,1.876,0,0,1,5.95,20.426Zm3.536-3.267A4,4,0,0,1,5.557,13.9L3.97,5.518v0L3.281,1.8H.759A.838.838,0,0,1,0,.9.839.839,0,0,1,.759,0H4.147A1,1,0,0,1,5.13.82l.654,3.512h13.7a2,2,0,0,1,1.977,2.3L20.4,13.751a4,4,0,0,1-3.955,3.408Z" />
    </svg>
  );
}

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

// ─── Wheel number transition ──────────────────────────────────────────────────

const wheelTransition = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 38,
  mass: 0.8,
};

// ─── Bag Icon with Animated Count ────────────────────────────────────────────

/**
 * Solid shopping bag icon with the cart quantity displayed inside the bag body.
 *
 * ## Number animation
 * Slot-machine (wheel) roll: entering digit comes from below, exiting digit
 * leaves upward. Each unique `count` value gets its own keyed `motion.span`
 * so AnimatePresence can cross-fade / cross-slide them.
 *
 * The text colour matches the FAB background (`var(--k-color-primary)`) so the
 * digit appears "etched" through the white solid bag, regardless of theme.
 *
 * @param count - Current cart total quantity.
 */
function BagIcon({count}: {count: number}) {
  // direction ref is kept for potential future directional animation
  const prevRef = useRef(count);
  const direction = count >= prevRef.current ? 1 : -1;

  useEffect(() => {
    prevRef.current = count;
  });

  const label = count > 99 ? '99' : String(count);

  return (
    // overflow-hidden clips the entering/exiting digit outside the icon bounds
    <div className="relative size-6 overflow-hidden -ms-0.5 mt-0.5">
      {/* Custom cart — fill="currentColor" → white inside the primary Fab */}
      <ShopCartIcon className="size-6 fill-white" />

      {/*
       * motion.span IS the absolute overlay — fills the bag area, then uses
       * flex alignment to sit in the bag body (below the handle).
       * Direct initial/animate/exit avoids the "custom not passed to initial"
       * bug that prevented the digit from ever rendering.
       */}
      <AnimatePresence mode="sync" initial={false}>
        {count > 0 && (
          <motion.span
            key={count}
            initial={{y: `${direction * 60}%`, opacity: 0}}
            animate={{y: 0, opacity: 1}}
            exit={{y: `${-direction * 60}%`, opacity: 0}}
            transition={wheelTransition}
            className="absolute font-semibold inset-0 ms-1 flex items-center justify-center text-[11px] leading-none select-none pointer-events-none text-primary"
            aria-label={`${count} items in cart`}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Fab Button ───────────────────────────────────────────────────────────────

/**
 * Konsta `Fab` circle with the animated bag icon.
 * `rounded-full!` ensures a perfect circle on both iOS and Material themes.
 * `p-[11px]!` sets a balanced 11 px padding around the 24 px icon (46 px total).
 */
function FabButton({count}: {count: number}) {
  return (
    <Fab
      component="button"
      aria-label={`Cart — ${count} item${count !== 1 ? 's' : ''}`}
      className="rounded-full bg-primary shadow-xl w-13 h-13"
      icon={<BagIcon count={count} />}
    />
  );
}

// ─── Cart Count (inner async layer) ──────────────────────────────────────────

/**
 * Reads the resolved cart from `Await` and feeds live quantity to `FabButton`.
 * `useOptimisticCart` gives instant updates before the server confirms.
 */
function FabWithCount() {
  const originalCart = useAsyncValue() as CartApiQueryFragment | null;
  const cart = useOptimisticCart(originalCart);
  return <FabButton count={cart?.totalQuantity ?? 0} />;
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

  useEffect(() => {
    if (!detailRoute) setScrollHidden(false);
  }, [pathname, detailRoute]);

  const {scrollY} = useScroll();
  useMotionValueEvent(scrollY, 'change', (latest) => {
    if (detailRoute) return;
    const previous = scrollY.getPrevious() ?? 0;
    if (latest > previous && latest > 60) setScrollHidden(true);
    else if (latest < previous) setScrollHidden(false);
  });

  const isToolbarHidden = detailRoute || scrollHidden;

  return (
    <motion.div
      className="fixed right-4 z-40"
      initial="toolbarUp"
      variants={fabVariants}
      animate={isToolbarHidden ? 'toolbarDown' : 'toolbarUp'}
      style={{
        bottom: `calc(${TOOLBAR_HEIGHT + MARGIN}px + env(safe-area-inset-bottom, 0px))`,
      }}
    >
      <Suspense fallback={<FabButton count={0} />}>
        <Await resolve={cart} errorElement={<FabButton count={0} />}>
          <FabWithCount />
        </Await>
      </Suspense>
    </motion.div>
  );
}
