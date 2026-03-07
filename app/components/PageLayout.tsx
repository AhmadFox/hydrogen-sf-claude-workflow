import {Await, Link} from 'react-router';
import {
  Suspense,
  useId,
  useState,
  useEffect,
  useCallback,
  createContext,
  useContext,
} from 'react';
import type {
  CartApiQueryFragment,
  FooterQuery,
  HeaderQuery,
} from 'storefrontapi.generated';
import {KonstaProvider, App} from 'konsta/react';
import {Aside} from '~/components/Aside';
import {Footer} from '~/components/Footer';
import {Header, HeaderMenu} from '~/components/Header';
import {CartMain} from '~/components/CartMain';
import {
  SEARCH_ENDPOINT,
  SearchFormPredictive,
} from '~/components/SearchFormPredictive';
import {SearchResultsPredictive} from '~/components/SearchResultsPredictive';
import {ToolBar} from '~/components/ToolBar';
import {CartFlouid} from '~/components/CartFlouid';

// ─── Konsta Theme Types ───────────────────────────────────────────────────────

type KonstaTheme = 'ios' | 'material';

interface KonstaThemeContextValue {
  /** Active Konsta UI theme — 'ios' on Apple devices, 'material' on Android/Desktop */
  theme: KonstaTheme;
  /** Whether dark mode is currently active */
  dark: boolean;
  /** Toggle dark/light mode manually */
  toggleDark: () => void;
  /** Set dark mode explicitly */
  setDark: (value: boolean) => void;
  /** Whether the ToolBar is currently hidden (slid off-screen) */
  toolbarHidden: boolean;
  /** Called by ToolBar to broadcast its visibility state to sibling components */
  setToolbarHidden: (hidden: boolean) => void;
}

// ─── Konsta Theme Context ─────────────────────────────────────────────────────

const KonstaThemeContext = createContext<KonstaThemeContextValue>({
  theme: 'material',
  dark: false,
  toggleDark: () => {},
  setDark: () => {},
  toolbarHidden: false,
  setToolbarHidden: () => {},
});

/**
 * Hook to access the active Konsta theme and dark mode state from any child component.
 * @returns `{ theme, dark, toggleDark, setDark }`
 */
export const useKonstaTheme = () => useContext(KonstaThemeContext);

// ─── Platform & Dark Mode Detection (Client-Only) ────────────────────────────

/**
 * Detects the platform theme from the User-Agent.
 * Returns 'ios' for Apple devices, 'material' for everything else.
 * Safe to call only on the client (inside useEffect).
 */
function detectPlatformTheme(): KonstaTheme {
  if (typeof navigator === 'undefined') return 'material';
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ? 'ios' : 'material';
}

/**
 * Reads the system-level dark mode preference via CSS media query.
 * Safe to call only on the client (inside useEffect).
 */
function detectDarkMode(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

// ─── PageLayout Props ─────────────────────────────────────────────────────────

interface PageLayoutProps {
  cart: Promise<CartApiQueryFragment | null>;
  footer: Promise<FooterQuery | null>;
  header: HeaderQuery;
  isLoggedIn: Promise<boolean>;
  publicStoreDomain: string;
  children?: React.ReactNode;
}

// ─── PageLayout Component ─────────────────────────────────────────────────────

/**
 * Root layout component for the Hydrogen storefront.
 * Wraps the entire app with KonstaProvider and App for platform-adaptive theming.
 *
 * - Theme is auto-detected: 'ios' on Apple devices, 'material' on Android/Desktop.
 * - Dark mode follows the OS `prefers-color-scheme` preference and updates live.
 * - `useKonstaTheme()` can be used anywhere in the tree to read/change the theme.
 *
 * @param props - Layout data from the root loader
 */
export function PageLayout({
  cart,
  children = null,
  footer,
  header,
  isLoggedIn,
  publicStoreDomain,
}: PageLayoutProps) {
  // SSR-safe defaults: 'material' + light. Updated on the client after hydration.
  const [theme, setTheme] = useState<KonstaTheme>('material');
  const [dark, setDark] = useState(false);
  const [toolbarHidden, setToolbarHidden] = useState(false);

  useEffect(() => {
    // Detect platform (iOS vs Material/Android) after hydration
    setTheme(detectPlatformTheme());

    // Detect initial OS dark mode preference
    setDark(detectDarkMode());

    // Listen for OS dark mode changes in real-time
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMqChange = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener('change', onMqChange);
    return () => mq.removeEventListener('change', onMqChange);
  }, []);

  const toggleDark = useCallback(() => setDark((prev) => !prev), []);

  return (
    <KonstaThemeContext.Provider
      value={{theme, dark, toggleDark, setDark, toolbarHidden, setToolbarHidden}}
    >
      {/*
       * KonstaProvider — injects the theme context used by all Konsta components.
       * Must be the outermost Konsta wrapper.
       */}
      <KonstaProvider theme={theme} dark={dark}>
        {/*
         * App — the visual root for Konsta UI.
         * - safeAreas: adds padding for iOS notch & home indicator
         * - min-h-screen: ensures it covers the full viewport
         */}
        <App theme={theme} dark={dark} safeAreas className="min-h-screen">
          <Aside.Provider>
            <CartAside cart={cart} />
            <SearchAside />
            <MobileMenuAside
              header={header}
              publicStoreDomain={publicStoreDomain}
            />
            {header && (
              <Header
                header={header}
                cart={cart}
                isLoggedIn={isLoggedIn}
                publicStoreDomain={publicStoreDomain}
              />
            )}
            {/* pb-20 prevents page content from being hidden behind the fixed ToolBar */}
            <main className="pb-20">{children}</main>
            <Footer
              footer={footer}
              header={header}
              publicStoreDomain={publicStoreDomain}
            />
            <ToolBar />
            <CartFlouid cart={cart} />
          </Aside.Provider>
        </App>
      </KonstaProvider>
    </KonstaThemeContext.Provider>
  );
}

// ─── Aside Components ─────────────────────────────────────────────────────────

/**
 * Slide-in cart sidebar rendered as a Konsta-compatible aside.
 * @param cart - Promise resolving to the cart data
 */
function CartAside({cart}: {cart: PageLayoutProps['cart']}) {
  return (
    <Aside type="cart" heading="CART">
      <Suspense fallback={<p>Loading cart ...</p>}>
        <Await resolve={cart}>
          {(resolvedCart) => <CartMain cart={resolvedCart} layout="aside" />}
        </Await>
      </Suspense>
    </Aside>
  );
}

/**
 * Slide-in predictive search sidebar.
 */
function SearchAside() {
  const queriesDatalistId = useId();
  return (
    <Aside type="search" heading="SEARCH">
      <div className="predictive-search">
        <br />
        <SearchFormPredictive>
          {({fetchResults, goToSearch, inputRef}) => (
            <>
              <input
                name="q"
                onChange={fetchResults}
                onFocus={fetchResults}
                placeholder="Search"
                ref={inputRef}
                type="search"
                list={queriesDatalistId}
              />
              &nbsp;
              <button onClick={goToSearch}>Search</button>
            </>
          )}
        </SearchFormPredictive>

        <SearchResultsPredictive>
          {({items, total, term, state, closeSearch}) => {
            const {articles, collections, pages, products, queries} = items;

            if (state === 'loading' && term.current) {
              return <div>Loading...</div>;
            }

            if (!total) {
              return <SearchResultsPredictive.Empty term={term} />;
            }

            return (
              <>
                <SearchResultsPredictive.Queries
                  queries={queries}
                  queriesDatalistId={queriesDatalistId}
                />
                <SearchResultsPredictive.Products
                  products={products}
                  closeSearch={closeSearch}
                  term={term}
                />
                <SearchResultsPredictive.Collections
                  collections={collections}
                  closeSearch={closeSearch}
                  term={term}
                />
                <SearchResultsPredictive.Pages
                  pages={pages}
                  closeSearch={closeSearch}
                  term={term}
                />
                <SearchResultsPredictive.Articles
                  articles={articles}
                  closeSearch={closeSearch}
                  term={term}
                />
                {term.current && total ? (
                  <Link
                    onClick={closeSearch}
                    to={`${SEARCH_ENDPOINT}?q=${term.current}`}
                  >
                    <p>
                      View all results for <q>{term.current}</q>
                      &nbsp; →
                    </p>
                  </Link>
                ) : null}
              </>
            );
          }}
        </SearchResultsPredictive>
      </div>
    </Aside>
  );
}

/**
 * Slide-in mobile navigation menu.
 * @param header - Header data containing the navigation menu
 * @param publicStoreDomain - The store's public domain for URL stripping
 */
function MobileMenuAside({
  header,
  publicStoreDomain,
}: {
  header: PageLayoutProps['header'];
  publicStoreDomain: PageLayoutProps['publicStoreDomain'];
}) {
  return (
    header.menu &&
    header.shop.primaryDomain?.url && (
      <Aside type="mobile" heading="MENU">
        <HeaderMenu
          menu={header.menu}
          viewport="mobile"
          primaryDomainUrl={header.shop.primaryDomain.url}
          publicStoreDomain={publicStoreDomain}
        />
      </Aside>
    )
  );
}
