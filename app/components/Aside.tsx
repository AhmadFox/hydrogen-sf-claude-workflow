import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import {Panel, Page, Navbar} from 'konsta/react';
import {XMarkIcon} from '@heroicons/react/24/outline';

// ─── Types ────────────────────────────────────────────────────────────────────

type AsideType = 'search' | 'cart' | 'mobile' | 'closed';

type AsideContextValue = {
  type: AsideType;
  open: (mode: AsideType) => void;
  close: () => void;
};

// ─── Panel Side Map ───────────────────────────────────────────────────────────

/** Mobile menu slides in from the left; cart and search from the right. */
const PANEL_SIDE: Record<Exclude<AsideType, 'closed'>, 'left' | 'right'> = {
  mobile: 'left',
  search: 'right',
  cart: 'right',
};

// ─── Aside Component ──────────────────────────────────────────────────────────

/**
 * A Konsta UI `Panel` slide-in drawer.
 *
 * - `type="mobile"` → slides from the **left** (navigation menu)
 * - `type="cart"` / `type="search"` → slides from the **right**
 *
 * The panel is `floating` (renders above page content with a semi-transparent
 * backdrop) and includes a Konsta `Navbar` with the provided `heading` as the
 * title and an `XMarkIcon` close button on the right.
 *
 * Pressing `Escape` also closes the panel.
 *
 * @example
 * ```jsx
 * <Aside type="cart" heading="Cart">
 *   <CartMain cart={cart} />
 * </Aside>
 * ```
 */
export function Aside({
  children,
  heading,
  type,
}: {
  children?: React.ReactNode;
  type: AsideType;
  heading: React.ReactNode;
}) {
  const {type: activeType, close} = useAside();
  const expanded = type === activeType;

  // Close on Escape key
  useEffect(() => {
    const controller = new AbortController();
    if (expanded) {
      document.addEventListener(
        'keydown',
        (e: KeyboardEvent) => {
          if (e.key === 'Escape') close();
        },
        {signal: controller.signal},
      );
    }
    return () => controller.abort();
  }, [close, expanded]);

  const side = PANEL_SIDE[type as Exclude<AsideType, 'closed'>] ?? 'right';

  return (
    <Panel
      side={side}
      opened={expanded}
      onBackdropClick={close}
      // w-80 = 320 px; max-w-[90vw] caps it on small screens
      // rounded-none! overrides any corner rounding Konsta applies
      className="w-80! max-w-[90vw]! rounded-none!"
    >
      <Page>
        <Navbar
          title={heading}
          centerTitle
          // Smaller title than the default 17px (iOS) / 22px (Material)
          titleFontSizeIos="text-sm"
          titleFontSizeMaterial="text-base"
          right={
            <button
              className="flex items-center justify-center ios:size-11"
              onClick={close}
              aria-label="Close"
            >
              <XMarkIcon className="size-6" />
            </button>
          }
        />
        {children}
      </Page>
    </Panel>
  );
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AsideContext = createContext<AsideContextValue | null>(null);

Aside.Provider = function AsideProvider({children}: {children: ReactNode}) {
  const [type, setType] = useState<AsideType>('closed');

  return (
    <AsideContext.Provider
      value={{
        type,
        open: setType,
        close: () => setType('closed'),
      }}
    >
      {children}
    </AsideContext.Provider>
  );
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Access the global aside state from any component inside `<Aside.Provider>`.
 *
 * @returns `{ type, open, close }` — the current aside type and handlers
 */
export function useAside() {
  const aside = useContext(AsideContext);
  if (!aside) {
    throw new Error('useAside must be used within an AsideProvider');
  }
  return aside;
}
