import {useNavigate, useLocation} from 'react-router';
import {useState, useEffect} from 'react';
import {Tabbar, ToolbarPane} from 'konsta/react';
import {type Variants, motion, LayoutGroup} from 'framer-motion';
import {useKonstaTheme} from '~/context/KonstaTheme';

// ─── Heroicons — Outline (inactive) ──────────────────────────────────────────
import {
  HomeIcon as HomeOutline,
  Squares2X2Icon as GridOutline,
  MapPinIcon as MapPinOutline,
  PercentBadgeIcon as PercentOutline,
  UserIcon as UserOutline,
} from '@heroicons/react/24/outline';

// ─── Heroicons — Solid (active) ───────────────────────────────────────────────
import {
  HomeIcon as HomeSolid,
  Squares2X2Icon as GridSolid,
  MapPinIcon as MapPinSolid,
  PercentBadgeIcon as PercentSolid,
  UserIcon as UserSolid,
} from '@heroicons/react/24/solid';

// ─── Tab Definitions ──────────────────────────────────────────────────────────

interface TabItem {
  id: string;
  label: string;
  path: string;
  /** Exact match — true only for the homepage */
  exact: boolean;
  IconOutline: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  IconSolid: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}

const TABS: TabItem[] = [
  {
    id: 'home',
    label: 'Home',
    path: '/',
    exact: true,
    IconOutline: HomeOutline,
    IconSolid: HomeSolid,
  },
  {
    id: 'collections',
    label: 'Collections',
    path: '/collections',
    exact: false,
    IconOutline: GridOutline,
    IconSolid: GridSolid,
  },
  {
    id: 'offers',
    label: 'Offers',
    path: '/offers',
    exact: false,
    IconOutline: PercentOutline,
    IconSolid: PercentSolid,
  },
  {
    id: 'branches',
    label: 'Branches',
    path: '/branches',
    exact: false,
    IconOutline: MapPinOutline,
    IconSolid: MapPinSolid,
  },
  {
    id: 'account',
    label: 'Account',
    path: '/account',
    exact: false,
    IconOutline: UserOutline,
    IconSolid: UserSolid,
  },
];

// ─── Detail-Route Patterns ────────────────────────────────────────────────────

/**
 * Routes where the toolbar is ALWAYS hidden (detail/full-screen pages).
 * Matches both localised and non-localised paths.
 */
const ALWAYS_HIDDEN_PATTERNS: RegExp[] = [
  /\/collections\/[^/]+/,
  /\/products\/[^/]+/,
  /\/offers\/[^/]+/,
];

function isDetailRoute(pathname: string): boolean {
  return ALWAYS_HIDDEN_PATTERNS.some((p) => p.test(pathname));
}

// ─── Toolbar Slide Variants ───────────────────────────────────────────────────

const toolbarVariants: Variants = {
  visible: {y: 0, transition: {ease: 'easeOut' as const, duration: 0.3}},
  hidden: {y: '100%', transition: {ease: 'easeIn' as const, duration: 0.25}},
};

// ─── Single Tab Link ──────────────────────────────────────────────────────────

/**
 * Custom tab button with a sliding pill indicator.
 *
 * The pill is a `motion.span` with `layoutId="tab-pill"` that uses
 * `absolute inset-0` inside a **fixed-size wrapper span** (`w-12 h-9`).
 * This is critical: no `translateX(-50%)` centering is used, so Framer
 * Motion's FLIP animation (which works by adding/removing a translateX offset)
 * has nothing to fight against — the slide is perfectly smooth.
 *
 * Works identically on both iOS and Material themes since it bypasses
 * Konsta's native active styling entirely.
 *
 * @param tab      - Tab definition
 * @param isActive - Whether this tab is the current route
 * @param onClick  - Navigation handler
 */
function TabLink({
  tab,
  isActive,
  onClick,
}: {
  tab: TabItem;
  isActive: boolean;
  onClick: () => void;
}) {
  const Icon = isActive ? tab.IconSolid : tab.IconOutline;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={tab.label}
      aria-current={isActive ? 'page' : undefined}
      className="flex flex-1 flex-col items-center justify-center py-2.5 outline-none"
    >
      {/*
       * Fixed-size icon wrapper — the pill fills this container with `inset-0`.
       * Using fixed dimensions (not % or auto) means zero transform-based
       * centering, so Framer Motion FLIP has no interference.
       */}
      <span
        className={[
          'relative flex items-center justify-center w-12 h-11',
          isActive
            ? 'text-gray-900 dark:text-white'
            : 'text-gray-600 dark:text-gray-500',
        ].join(' ')}
      >
        {isActive && (
          <motion.span
            layoutId="tab-pill"
            className="absolute inset-0 rounded-2xl bg-white dark:bg-white/15 shadow-sm"
            transition={{type: 'spring', stiffness: 500, damping: 40, mass: 0.8}}
          />
        )}
        <Icon
          className="relative z-10 size-6"
          aria-hidden="true"
          strokeWidth={isActive ? undefined : 1.5}
        />
      </span>
    </button>
  );
}

// ─── ToolBar Component ────────────────────────────────────────────────────────

/**
 * Bottom navigation toolbar for the Hydrogen storefront.
 *
 * ## Visibility rules:
 * 1. **Detail routes** (`/collections/:h`, `/products/:h`, `/offers/:h`):
 *    Always hidden — slides off on entry, stays down permanently.
 * 2. **All other routes**:
 *    Scroll-aware — hides on scroll-down (>60 px), reveals on scroll-up.
 *    Resets to visible on every navigation to a non-detail page.
 *
 * ## Active indicator:
 * A `motion.span` with `layoutId="tab-pill"` lives inside each `TabLink`'s
 * fixed-size icon wrapper and is only rendered when that tab is active.
 * Framer Motion's FLIP animation slides it between tabs using spring physics.
 * Fixed-size wrapper ensures no translateX centering — pure position FLIP,
 * zero size delta, zero jump. Same visual result on iOS and Material.
 */
export function ToolBar() {
  const navigate = useNavigate();
  const {pathname} = useLocation();
  const {setToolbarHidden} = useKonstaTheme();

  const [scrollHidden, setScrollHidden] = useState(false);
  const detailRoute = isDetailRoute(pathname);

  // Reset scroll-based hiding whenever the user navigates to a non-detail page
  useEffect(() => {
    if (!detailRoute) setScrollHidden(false);
  }, [pathname, detailRoute]);

  const isHidden = detailRoute || scrollHidden;

  // Broadcast toolbar visibility to sibling components (e.g. CartFlouid)
  useEffect(() => {
    setToolbarHidden(isHidden);
  }, [isHidden, setToolbarHidden]);

  // Use capture-phase scroll listener so we catch scroll events fired by
  // Konsta's Page inner container (overflow-y: auto), not just window scroll.
  useEffect(() => {
    if (detailRoute) return;

    let lastY = 0;

    const onScroll = (e: Event) => {
      const el = e.target as Element;
      // el.scrollTop covers Konsta's inner Page div; window.scrollY is the
      // fallback for pages that still scroll on the window.
      const y = el.scrollTop > 0 ? el.scrollTop : window.scrollY;

      if (y > lastY && y > 60) setScrollHidden(true);
      else if (y < lastY) setScrollHidden(false);

      lastY = y;
    };

    document.addEventListener('scroll', onScroll, {capture: true, passive: true});
    return () =>
      document.removeEventListener('scroll', onScroll, {capture: true});
  }, [detailRoute]);

  return (
    <motion.div
      className="fixed bottom-0 left-0 right-0 z-30"
      initial="visible"
      variants={toolbarVariants}
      animate={isHidden ? 'hidden' : 'visible'}
      style={{paddingBottom: 'env(safe-area-inset-bottom, 0px)'}}
    >
      {/*
       * LayoutGroup scopes the `layoutId="tab-pill"` so it doesn't conflict
       * with any other layoutId in the page. Framer Motion's FLIP:
       * measures old pill position → mounts new pill at new position →
       * applies inverse translateX → spring-animates to 0. Pure position
       * change (no size delta) = perfectly smooth slide, zero jump.
       */}
      <LayoutGroup id="toolbar">
        <Tabbar>
          <ToolbarPane>
            {TABS.map((tab) => {
              const isActive = tab.exact
                ? pathname === tab.path
                : pathname.startsWith(tab.path);

              return (
                <TabLink
                  key={tab.id}
                  tab={tab}
                  isActive={isActive}
                  onClick={() => void navigate(tab.path)}
                />
              );
            })}
          </ToolbarPane>
        </Tabbar>
      </LayoutGroup>
    </motion.div>
  );
}
