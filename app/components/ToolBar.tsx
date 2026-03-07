import {useNavigate, useLocation} from 'react-router';
import {useState, useEffect} from 'react';
import {Tabbar} from 'konsta/react';
import {
  type Variants,
  motion,
  LayoutGroup,
  useScroll,
  useMotionValueEvent,
} from 'framer-motion';
import {useKonstaTheme} from '~/components/PageLayout';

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

// ─── Single Tab Button ────────────────────────────────────────────────────────

/**
 * Unified tab button used for both iOS and Material themes.
 *
 * Visual design:
 * - No background highlight — a single sliding underline indicator replaces it.
 * - Active icon: solid/filled. Inactive icon: outline with `strokeWidth={1}`.
 * - The sliding indicator uses Framer Motion `layoutId` so it smoothly animates
 *   from the previously-active tab to the newly-active tab.
 *
 * @param tab      - Tab definition
 * @param isActive - Whether this tab is the current route
 * @param onClick  - Navigation handler
 */
function TabButton({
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
      aria-current={isActive ? 'page' : undefined}
      className={[
        'flex flex-1 flex-col items-center justify-center gap-0',
        'transition-colors duration-200',
        isActive ? 'text-primary' : 'text-black/80 dark:text-white/80',
      ].join(' ')}
    >
      {/* Icon */}
      <Icon
        className="size-5 shrink-0 stroke-[1.25]"
        aria-hidden="true"
        {...(!isActive && {strokeWidth: 1})}
      />

      {/*
       * Label wrapper — `relative` + `pb-[5px]` reserves the space below
       * the text where the indicator will sit. The indicator uses
       * `left-0 right-0` so its width always matches the label text width
       * dynamically (e.g. "Home" is narrower than "Collections").
       */}
      <span className="relative pb-1 -mt-1">
        <span className="text-2xs font-medium tracking-wide">
          {tab.label}
        </span>

        {/*
         * Sliding indicator lives INSIDE the label span so its width equals
         * the text width. `layoutId` makes Framer Motion FLIP-animate this
         * element from the previous active tab's position/size to the new
         * one. tween (easeInOut) is used instead of spring to guarantee a
         * clean slide with zero overshoot or bounce.
         */}
        {isActive && (
          <motion.span
            layoutId="toolbar-indicator"
            className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-primary"
            transition={{
              type: 'tween',
              duration: 0.28,
              ease: [0.25, 0.46, 0.45, 0.94], // easeOutQuad — fast start, gentle finish
            }}
          />
        )}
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
 * A `2.5px` rounded bar sits at the bottom of the active tab and slides
 * between tabs using Framer Motion's `layoutId` shared-element transition
 * (spring physics: stiffness 500, damping 35).
 */
export function ToolBar() {
  const navigate = useNavigate();
  const {pathname} = useLocation();
  const {theme: _theme, setToolbarHidden} = useKonstaTheme();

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

  const {scrollY} = useScroll();
  useMotionValueEvent(scrollY, 'change', (latest) => {
    if (detailRoute) return;
    const previous = scrollY.getPrevious() ?? 0;
    if (latest > previous && latest > 60) setScrollHidden(true);
    else if (latest < previous) setScrollHidden(false);
  });

  return (
      <motion.div
      className="fixed bottom-0 left-0 right-0 z-50"
      initial="visible"
      variants={toolbarVariants}
      animate={isHidden ? 'hidden' : 'visible'}
      style={{paddingBottom: 'env(safe-area-inset-bottom, 0px)'}}
    >
      {/*
       * LayoutGroup scopes the `layoutId` so the sliding indicator
       * only competes with other elements inside this toolbar.
       */}
      <LayoutGroup id="toolbar">
        <Tabbar className='pt-2'>
          {TABS.map((tab) => {
            const isActive = tab.exact
              ? pathname === tab.path
              : pathname.startsWith(tab.path);

            const handleClick = () => {
              void navigate(tab.path);
            };

            return (
              <TabButton
                key={tab.id}
                tab={tab}
                isActive={isActive}
                onClick={handleClick}
              />
            );
          })}
        </Tabbar>
      </LayoutGroup>
    </motion.div>
  );
}
