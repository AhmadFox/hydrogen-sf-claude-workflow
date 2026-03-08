import {Suspense, useEffect, useRef} from 'react';
import {Await, useAsyncValue} from 'react-router';
import {useOptimisticCart} from '@shopify/hydrogen';
import {motion, AnimatePresence} from 'framer-motion';
import {useAside} from '~/components/Aside';
import type {CartApiQueryFragment} from 'storefrontapi.generated';

// ─── Custom Cart SVG ──────────────────────────────────────────────────────────

/**
 * Custom shopping cart SVG icon.
 * Uses `fill="currentColor"` so it inherits the parent text colour — white
 * when placed inside the primary circle button.
 *
 * @param className - Optional Tailwind classes (size, colour overrides, etc.)
 */
export function ShopCartIcon({className}: {className?: string}) {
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

// ─── Wheel transition shared constant ────────────────────────────────────────

const wheelTransition = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 38,
  mass: 0.8,
};

// ─── Cart Bag Icon with Animated Count ───────────────────────────────────────

/**
 * The `ShopCartIcon` SVG with the cart quantity overlaid inside the bag body.
 *
 * ## Animation
 * Slot-machine (wheel) roll — entering digit arrives from below, exiting digit
 * departs upward. Each unique `count` gets its own keyed `motion.span` so
 * `AnimatePresence` can cross-slide them cleanly.
 *
 * The counter text uses `text-primary` so it reads as "etched" through the
 * white bag fill regardless of the app theme.
 *
 * @param count - Cart total quantity.
 */
export function CartBagIcon({count}: {count: number}) {
  const prevRef = useRef(count);
  const direction = count >= prevRef.current ? 1 : -1;

  useEffect(() => {
    prevRef.current = count;
  });

  const label = count > 99 ? '99' : String(count);

  return (
    <div className="relative size-6 overflow-hidden -ms-0.5 mt-0.5">
      <ShopCartIcon className="size-6 fill-white" />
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

// ─── Cart Icon Button ─────────────────────────────────────────────────────────

interface CartIconButtonProps {
  /** Current cart item count — shown as animated number inside the bag. */
  count: number;
  /** Called when the button is tapped — typically opens the cart panel. */
  onOpen: () => void;
}

/**
 * Primary-coloured circular cart button with the `ShopCartIcon` and an
 * animated wheel counter.
 *
 * Drop-in for both `CartFlouid` (floating FAB) and `ToolbarFloating` (right
 * circle in the floating row). Identical look in both locations.
 *
 * @param count  - Cart total quantity.
 * @param onOpen - Action to perform on press (open cart panel).
 */
export function CartIconButton({count, onOpen}: CartIconButtonProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Cart — ${count} item${count !== 1 ? 's' : ''}`}
      className="size-14 rounded-full bg-primary shadow-xl flex items-center justify-center flex-none"
    >
      <CartBagIcon count={count} />
    </button>
  );
}

// ─── Async layer (must be rendered inside <Await>) ────────────────────────────

/**
 * Reads the resolved cart from the nearest `<Await>` context and renders
 * `CartIconButton`. Uses `useOptimisticCart` for instant optimistic updates.
 *
 * Must be a direct child of `<Await resolve={cart}>`.
 */
function CartIconButtonAsync() {
  const originalCart = useAsyncValue() as CartApiQueryFragment | null;
  const cart = useOptimisticCart(originalCart);
  const {open} = useAside();
  return (
    <CartIconButton
      count={cart?.totalQuantity ?? 0}
      onOpen={() => open('cart')}
    />
  );
}

// ─── CartButtonWithAwait (drop-in, self-contained) ────────────────────────────

interface CartButtonWithAwaitProps {
  /** Deferred cart promise from the root loader. */
  cart: Promise<CartApiQueryFragment | null>;
}

/**
 * Self-contained cart button that handles `Suspense` and `Await` internally.
 *
 * Usage (identical in CartFlouid and ToolbarFloating):
 * ```tsx
 * <CartButtonWithAwait cart={cart} />
 * ```
 *
 * Shows `CartIconButton` with count=0 while the cart resolves, then switches to
 * the live count with the wheel-flip animation on every change.
 *
 * @param cart - Deferred cart promise from the root loader.
 */
export function CartButtonWithAwait({cart}: CartButtonWithAwaitProps) {
  const {open} = useAside();
  const fallback = (
    <CartIconButton count={0} onOpen={() => open('cart')} />
  );

  return (
    <Suspense fallback={fallback}>
      <Await resolve={cart} errorElement={fallback}>
        <CartIconButtonAsync />
      </Await>
    </Suspense>
  );
}
