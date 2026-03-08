import {useLoaderData, useNavigate} from 'react-router';
import type {Route} from './+types/pages.$handle';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {Page as KonstaPage, Navbar, NavbarBackLink} from 'konsta/react';

export const meta: Route.MetaFunction = ({data}) => {
  return [{title: `Hydrogen | ${data?.page.title ?? ''}`}];
};

export async function loader(args: Route.LoaderArgs) {
  const deferredData = loadDeferredData(args);
  const criticalData = await loadCriticalData(args);
  return {...deferredData, ...criticalData};
}

async function loadCriticalData({context, request, params}: Route.LoaderArgs) {
  if (!params.handle) {
    throw new Error('Missing page handle');
  }

  const [{page}] = await Promise.all([
    context.storefront.query(PAGE_QUERY, {
      variables: {handle: params.handle},
    }),
  ]);

  if (!page) {
    throw new Response('Not Found', {status: 404});
  }

  redirectIfHandleIsLocalized(request, {handle: params.handle, data: page});

  return {page};
}

function loadDeferredData({context}: Route.LoaderArgs) {
  return {};
}

/**
 * Static Shopify page (e.g. /pages/about).
 * Navbar: page title | NavbarBackLink left (navigate -1).
 */
export default function Page() {
  const {page} = useLoaderData<typeof loader>();
  const navigate = useNavigate();

  return (
    <KonstaPage>
      <Navbar
        title={page.title}
        centerTitle
        left={
          <NavbarBackLink
            onClick={() => void navigate(-1)}
            showText={false}
          />
        }
      />
      <article
        className="page px-4 py-4"
        dangerouslySetInnerHTML={{__html: page.body}}
      />
    </KonstaPage>
  );
}

const PAGE_QUERY = `#graphql
  query Page(
    $language: LanguageCode,
    $country: CountryCode,
    $handle: String!
  )
  @inContext(language: $language, country: $country) {
    page(handle: $handle) {
      handle
      id
      title
      body
      seo {
        description
        title
      }
    }
  }
` as const;
