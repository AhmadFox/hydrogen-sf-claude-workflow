import {Await, Link, useFetcher, useNavigate} from 'react-router';
import {Suspense, useState, useEffect, useCallback} from 'react';
import {
  KonstaThemeContext,
  useKonstaTheme,
  type KonstaTheme,
} from '~/context/KonstaTheme';
import type {
  CartApiQueryFragment,
  FooterQuery,
  HeaderQuery,
} from 'storefrontapi.generated';
import {Image, Money} from '@shopify/hydrogen';
import {KonstaProvider, App, Panel, Page, Navbar, Searchbar, BlockTitle} from 'konsta/react';
import {
  XMarkIcon,
  ChevronLeftIcon,
  MagnifyingGlassIcon,
  UserCircleIcon,
  PhoneIcon,
  EnvelopeIcon,
  MapPinIcon,
  ArrowRightOnRectangleIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import {Aside, useAside} from '~/components/Aside';
import {Footer} from '~/components/Footer';
import {HeaderMenu} from '~/components/Header';
import {CartMain} from '~/components/CartMain';
import {SEARCH_ENDPOINT} from '~/components/SearchFormPredictive';
import {SearchResultsPredictive} from '~/components/SearchResultsPredictive';
import type {PredictiveSearchReturn} from '~/lib/search';
import {ToolBar} from '~/components/ToolBar';
import {CartFlouid} from '~/components/CartFlouid';
import {ToolbarFloating} from '~/components/ToolbarFloating';

// KonstaTheme types, context and useKonstaTheme hook live in ~/context/KonstaTheme.tsx
// to avoid a circular import with ToolBar / CartFlouid which also consume the hook.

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

// ─── Customer Menu Data Type ──────────────────────────────────────────────────

/** Basic customer profile fields used in the mobile menu panel header. */
export interface CustomerMenuData {
  firstName?: string | null;
  lastName?: string | null;
  emailAddress?: {emailAddress: string} | null;
  phoneNumber?: {phoneNumber: string} | null;
  defaultAddress?: {city?: string | null; country?: string | null} | null;
}

// ─── PageLayout Props ─────────────────────────────────────────────────────────

interface PageLayoutProps {
  cart: Promise<CartApiQueryFragment | null>;
  footer: Promise<FooterQuery | null>;
  header: HeaderQuery;
  isLoggedIn: Promise<boolean>;
  publicStoreDomain: string;
  children?: React.ReactNode;
  /** Deferred customer profile data for the menu panel header (null when not logged in). */
  customer?: Promise<CustomerMenuData | null>;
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
  customer,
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
              isLoggedIn={isLoggedIn}
              customer={customer}
            />
            {/* pb-20 prevents page content from being hidden behind the fixed ToolBar */}
            <main className="pb-20">{children}</main>
            <Footer
              footer={footer}
              header={header}
              publicStoreDomain={publicStoreDomain}
            />
            <ToolBar />
            <CartFlouid cart={cart} />
            <ToolbarFloating cart={cart} />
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
 * Slide-in predictive search panel using Konsta Searchbar.
 * Shows live product results as the user types, with a "View all" link to the full results page.
 */
function SearchAside() {
  const {type: activeType, close} = useAside();
  const expanded = activeType === 'search';
  const fetcher = useFetcher<PredictiveSearchReturn>({key: 'search'});
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  // Reset query when the panel closes so it's fresh on next open.
  useEffect(() => {
    if (!expanded) setQuery('');
  }, [expanded]);

  /** Submit a new predictive search query via the shared 'search' fetcher key. */
  function handleInput(e: React.FormEvent<HTMLInputElement>) {
    const val = (e.target as HTMLInputElement).value;
    setQuery(val);
    void fetcher.submit(
      {q: val || '', limit: 5, predictive: true},
      {method: 'GET', action: SEARCH_ENDPOINT},
    );
  }

  /** Clear query and reset results. */
  function handleClear() {
    setQuery('');
    void fetcher.submit(
      {q: '', limit: 5, predictive: true},
      {method: 'GET', action: SEARCH_ENDPOINT},
    );
  }

  /** Navigate to the full search results page. */
  function goToSearch() {
    void navigate(
      `${SEARCH_ENDPOINT}${query ? `?q=${encodeURIComponent(query)}` : ''}`,
    );
    close();
  }

  return (
    <Panel
      side="right"
      opened={expanded}
      onBackdropClick={close}
      className="w-full! rounded-none!"
    >
      <Page>
        <Navbar
          title="Search"
          left={
            <button
              className="flex items-center justify-center p-1"
              onClick={close}
              aria-label="Close search"
            >
              <ChevronLeftIcon className="size-6" />
            </button>
          }
          subnavbar={
            <Searchbar
              value={query}
              onInput={handleInput}
              onClear={handleClear}
              placeholder="Search"
            />
          }
        />

        <SearchResultsPredictive>
          {({items, total, term, state, closeSearch}) => {
            const {products} = items;

            if (!term.current) {
              return (
                <div className="flex flex-col items-center justify-center pt-24 gap-3 text-gray-400">
                  <MagnifyingGlassIcon className="size-14 opacity-25" />
                  <p className="text-base">Search for products, collections &amp; more</p>
                </div>
              );
            }

            if (state === 'loading') {
              return (
                <div className="flex items-center justify-center pt-24 text-gray-400">
                  <p>Searching…</p>
                </div>
              );
            }

            if (!total) {
              return (
                <div className="flex flex-col items-center justify-center pt-24 gap-2 text-gray-400">
                  <MagnifyingGlassIcon className="size-12 opacity-25" />
                  <p className="text-base font-medium">No results</p>
                  <p className="text-sm">Nothing found for &ldquo;{term.current}&rdquo;</p>
                </div>
              );
            }

            return (
              <div>
                {products.length > 0 && (
                  <>
                    <BlockTitle>Products</BlockTitle>
                    <div className="divide-y divide-gray-100 dark:divide-gray-800">
                      {products.map((product) => {
                        const productUrl = `/products/${product.handle}`;
                        const price =
                          product?.selectedOrFirstAvailableVariant?.price;
                        const image =
                          product?.selectedOrFirstAvailableVariant?.image;
                        return (
                          <Link
                            key={product.id}
                            to={productUrl}
                            onClick={closeSearch}
                            className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-900 active:bg-gray-100 dark:active:bg-gray-800 transition-colors"
                          >
                            {image ? (
                              <Image
                                alt={image.altText ?? product.title}
                                src={image.url}
                                width={56}
                                height={56}
                                className="size-14 rounded-xl object-cover shrink-0"
                              />
                            ) : (
                              <div className="size-14 rounded-xl bg-gray-100 dark:bg-gray-800 shrink-0" />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">
                                {product.title}
                              </p>
                              {price && (
                                <p className="text-primary text-sm mt-0.5 font-medium">
                                  <Money data={price} />
                                </p>
                              )}
                            </div>
                            <ChevronRightIcon className="size-4 text-gray-400 shrink-0" />
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}

                {query && total > 0 && (
                  <div className="px-4 pt-4">
                    <button
                      onClick={goToSearch}
                      className="w-full text-center text-primary py-2 text-sm font-medium"
                    >
                      View all results for &ldquo;{query}&rdquo; →
                    </button>
                  </div>
                )}
              </div>
            );
          }}
        </SearchResultsPredictive>
      </Page>
    </Panel>
  );
}

/**
 * Slide-in mobile navigation panel with a personalised header.
 *
 * - **Logged-in**: shows avatar initials, full name, contact info and location.
 *   Tapping the header navigates to the account profile page.
 * - **Guest**: shows a bold "Welcome Guest!" greeting with a login/register CTA.
 *
 * Below the header the standard `HeaderMenu` navigation links are rendered.
 *
 * @param header - Header data containing the navigation menu
 * @param publicStoreDomain - The store's public domain for URL stripping
 * @param isLoggedIn - Deferred boolean promise from the root loader
 * @param customer - Deferred customer profile promise from the root loader
 */
function MobileMenuAside({
  customer,
  header,
  isLoggedIn,
  publicStoreDomain,
}: {
  header: PageLayoutProps['header'];
  publicStoreDomain: PageLayoutProps['publicStoreDomain'];
  isLoggedIn: PageLayoutProps['isLoggedIn'];
  customer: PageLayoutProps['customer'];
}) {
  const {type: activeType, close} = useAside();
  const expanded = activeType === 'mobile';

  return (
    <Panel
      side="left"
      opened={expanded}
      onBackdropClick={close}
      className="w-80! max-w-[90vw]! rounded-none!"
    >
      <Page>
        {/* ── Personalised header ─────────────────────────────────── */}
        <div className="relative bg-(--k-color-primary) text-white px-5 pt-12 pb-7">
          {/* Close button */}
          <button
            onClick={close}
            className="absolute top-3 right-3 flex items-center justify-center p-2 rounded-full bg-white/10 active:bg-white/20 transition-colors"
            aria-label="Close menu"
          >
            <XMarkIcon className="size-5" />
          </button>

          <Suspense fallback={<GuestMenuHeader />}>
            <Await resolve={isLoggedIn}>
              {(loggedIn) =>
                loggedIn && customer ? (
                  <Suspense fallback={<GuestMenuHeader />}>
                    <Await resolve={customer}>
                      {(cust) =>
                        cust ? (
                          <LoggedInMenuHeader customer={cust} />
                        ) : (
                          <GuestMenuHeader />
                        )
                      }
                    </Await>
                  </Suspense>
                ) : (
                  <GuestMenuHeader />
                )
              }
            </Await>
          </Suspense>
        </div>

        {/* ── Navigation links ────────────────────────────────────── */}
        {header.menu && header.shop.primaryDomain?.url && (
          <HeaderMenu
            menu={header.menu}
            viewport="mobile"
            primaryDomainUrl={header.shop.primaryDomain.url}
            publicStoreDomain={publicStoreDomain}
          />
        )}
      </Page>
    </Panel>
  );
}

/**
 * Menu header shown when the customer is authenticated.
 * Displays avatar initials, full name, contact info and location.
 * The entire block links to the account profile page.
 *
 * @param customer - Resolved customer profile data
 */
function LoggedInMenuHeader({customer}: {customer: CustomerMenuData}) {
  const fullName = [customer.firstName, customer.lastName]
    .filter(Boolean)
    .join(' ');
  const initials = [customer.firstName?.[0], customer.lastName?.[0]]
    .filter(Boolean)
    .join('')
    .toUpperCase();
  const contact =
    customer.phoneNumber?.phoneNumber ||
    customer.emailAddress?.emailAddress;
  const isPhone = Boolean(customer.phoneNumber?.phoneNumber);
  const location = [
    customer.defaultAddress?.city,
    customer.defaultAddress?.country,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Link to="/account" className="block">
      {/* Avatar circle */}
      <div className="size-16 rounded-full bg-white/25 flex items-center justify-center mb-3">
        {initials ? (
          <span className="text-xl font-bold">{initials}</span>
        ) : (
          <UserCircleIcon className="size-9" />
        )}
      </div>

      {fullName && (
        <p className="text-lg font-bold leading-tight">{fullName}</p>
      )}

      {contact && (
        <div className="flex items-center gap-1.5 mt-1.5 opacity-85">
          {isPhone ? (
            <PhoneIcon className="size-3.5 shrink-0" />
          ) : (
            <EnvelopeIcon className="size-3.5 shrink-0" />
          )}
          <span className="text-xs">{contact}</span>
        </div>
      )}

      {location && (
        <div className="flex items-center gap-1.5 mt-1 opacity-85">
          <MapPinIcon className="size-3.5 shrink-0" />
          <span className="text-xs">{location}</span>
        </div>
      )}
    </Link>
  );
}

/**
 * Menu header shown when the visitor is not logged in.
 * Renders a bold greeting, a login / create-account CTA and a brief sub-text.
 */
function GuestMenuHeader() {
  return (
    <div>
      {/* Generic user avatar placeholder */}
      <div className="size-16 rounded-full bg-white/25 flex items-center justify-center mb-3">
        <UserCircleIcon className="size-9" />
      </div>

      <p className="text-2xl font-extrabold leading-tight">Welcome Guest!</p>

      <Link
        to="/account/login"
        className="inline-flex items-center gap-2 mt-3 text-white font-semibold text-sm"
      >
        <ArrowRightOnRectangleIcon className="size-4 shrink-0" />
        Log in or Create Account
      </Link>

      <p className="text-xs opacity-70 mt-1">
        To get best offers &amp; track your orders
      </p>
    </div>
  );
}
