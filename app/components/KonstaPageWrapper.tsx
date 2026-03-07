import {
  Page,
  Navbar,
  Link as KonstaLink,
  Tabbar,
  TabbarLink,
  ToolbarPane,
} from 'konsta/react';
import {Link, useMatches, useLocation, useNavigate} from 'react-router';
import {
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  HomeIcon,
  ShoppingCartIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import {useAside} from '~/components/Aside';

/** Route handle type for navbar title */
export type RouteHandleWithTitle = {title?: string};

/**
 * Derives the current page title from route match (handle.title, loader data, or pathname).
 * @param match - Current route match from useMatches()
 * @returns Page title string
 */
function getPageTitle(match: ReturnType<typeof useMatches>[number]): string {
  if (!match) return 'Shop';
  const handle = match.handle as RouteHandleWithTitle | undefined;
  if (handle?.title) return handle.title;
  const data = match.data as Record<string, {title?: string}> | undefined;
  if (data?.collection?.title) return data.collection.title;
  if (data?.product?.title) return data.product.title;
  if (data?.page?.title) return data.page.title;
  if (data?.blog?.title) return data.blog.title;
  if (data?.article?.title) return data.article.title;
  const order = data?.order as {name?: string} | undefined;
  if (order?.name) return `Order ${order.name}`;
  const params = match.params as Record<string, string | undefined>;
  if (params?.handle) return params.handle;
  return 'Shop';
}

/**
 * Returns whether the back button should be shown (user is not on locale index).
 */
function useShowBack(): boolean {
  const location = useLocation();
  const pathname = location.pathname;
  // Index is e.g. / or /en-us or /en-us/
  const segments = pathname.replace(/\/$/, '').split('/').filter(Boolean);
  return segments.length > 1;
}

/**
 * Konsta UI Page wrapper with Navbar: title (from route), back icon (Heroicons), search icon (Heroicons).
 * Wraps all storefront page content in a Konsta Page with a fixed Navbar.
 */
/**
 * Returns whether the current route is the locale index (home).
 */
function useIsHome(): boolean {
  const location = useLocation();
  const segments = location.pathname.replace(/\/$/, '').split('/').filter(Boolean);
  return segments.length <= 1;
}

export function KonstaPageWrapper({children}: {children: React.ReactNode}) {
  const matches = useMatches();
  const navigate = useNavigate();
  const location = useLocation();
  const {open: openAside} = useAside();
  const showBack = useShowBack();
  const isHome = useIsHome();
  const currentMatch = matches[matches.length - 1];
  const title = getPageTitle(currentMatch);
  const pathname = location.pathname;
  const isCart = pathname.includes('/cart');
  const isAccount = pathname.includes('/account');
  const isSearch = pathname.includes('/search');

  return (
    <Page>
      <Navbar
        title={title}
        left={
          showBack ? (
            <KonstaLink
              {...({navbar: true, iconOnly: true} as object)}
              component="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
            >
              <ArrowLeftIcon className="w-6 h-6" aria-hidden />
            </KonstaLink>
          ) : null
        }
        right={
          <KonstaLink
            {...({navbar: true, iconOnly: true} as object)}
            component="button"
            onClick={() => openAside('search')}
            aria-label="Search"
          >
            <MagnifyingGlassIcon className="w-6 h-6" aria-hidden />
          </KonstaLink>
        }
      />
      <div className="relative pb-16 safe-area-bottom">{children}</div>
      <Tabbar icons labels className="left-0 bottom-0 fixed safe-area-bottom">
        <ToolbarPane>
          <TabbarLink
            linkProps={{component: Link, to: '/'}}
            active={isHome}
            icon={<HomeIcon className="w-6 h-6" aria-hidden />}
            label="Home"
          />
          <TabbarLink
            component="button"
            onClick={() => openAside('search')}
            active={isSearch}
            icon={<MagnifyingGlassIcon className="w-6 h-6" aria-hidden />}
            label="Search"
          />
          <TabbarLink
            component="button"
            onClick={() => openAside('cart')}
            active={isCart}
            icon={<ShoppingCartIcon className="w-6 h-6" aria-hidden />}
            label="Cart"
          />
          <TabbarLink
            linkProps={{component: Link, to: '/account'}}
            active={isAccount}
            icon={<UserCircleIcon className="w-6 h-6" aria-hidden />}
            label="Account"
          />
        </ToolbarPane>
      </Tabbar>
    </Page>
  );
}
