import {useEffect, useRef} from 'react';
import {motion, AnimatePresence} from 'framer-motion';
import {Fab} from 'konsta/react';

// ─── Custom Cart SVG ──────────────────────────────────────────────────────────

/**
 * Custom shopping-cart SVG.
 * Uses `fill="currentColor"` so it inherits the parent's text color —
 * white inside a primary Fab, or any color when used standalone.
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

// ─── Wheel counter transition ─────────────────────────────────────────────────

const wheelTransition = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 38,
  mass: 0.8,
};

// ─── Animated Cart Icon ───────────────────────────────────────────────────────

/**
 * Shopping-cart SVG with the cart quantity displayed inside the bag body.
 *
 * ## Counter animation
 * Slot-machine (wheel) roll: the entering digit slides in from below, the
 * exiting digit leaves upward. Each unique `count` value is its own keyed
 * `motion.span` so `AnimatePresence` can cross-slide them.
 *
 * The counter text color is `text-primary` so the digit appears "etched"
 * through the white cart icon regardless of the theme.
 *
 * @param count - Current cart total quantity.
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

// ─── Fab Button ───────────────────────────────────────────────────────────────

interface CartFabButtonProps {
  /** Current cart item count — shown inside the bag via wheel animation. */
  count: number;
  /** Optional click handler — e.g. open the cart panel. */
  onClick?: () => void;
}

/**
 * Reusable Konsta `Fab` circle containing the animated `CartBagIcon`.
 *
 * Used by both `CartFlouid` (fixed FAB) and `ToolbarFloating` (inline cart
 * button). Pass `onClick` to open the cart panel on tap.
 *
 * @param count   - Cart total quantity fed to `CartBagIcon`.
 * @param onClick - Optional press handler (e.g. `() => open('cart')`).
 */
export function CartFabButton({count, onClick}: CartFabButtonProps) {
  return (
    <Fab
      component="button"
      onClick={onClick}
      aria-label={`Cart — ${count} item${count !== 1 ? 's' : ''}`}
      className="rounded-full! bg-primary! shadow-xl! w-13! h-13!"
      icon={<CartBagIcon count={count} />}
    />
  );
}
