import {Await, useLoaderData, Link} from 'react-router';
import type {Route} from './+types/_index';
import {Suspense} from 'react';
import {Image} from '@shopify/hydrogen';
import type {
  FeaturedCollectionFragment,
  RecommendedProductsQuery,
} from 'storefrontapi.generated';
import {ProductItem} from '~/components/ProductItem';
import {Page, Navbar} from 'konsta/react';
import {Bars2Icon, MagnifyingGlassIcon} from '@heroicons/react/24/outline';
import {useAside} from '~/components/Aside';

export const meta: Route.MetaFunction = () => {
  return [{title: 'Hydrogen | Home'}];
};

export async function loader(args: Route.LoaderArgs) {
  const deferredData = loadDeferredData(args);
  const criticalData = await loadCriticalData(args);
  return {...deferredData, ...criticalData};
}

/**
 * Critical data — blocks initial render.
 * Fetches the featured collection and shop brand logo in parallel.
 */
async function loadCriticalData({context}: Route.LoaderArgs) {
  const [{collections}, {shop}] = await Promise.all([
    context.storefront.query(FEATURED_COLLECTION_QUERY),
    context.storefront.query(SHOP_QUERY),
  ]);

  return {
    featuredCollection: collections.nodes[0],
    shop,
  };
}

/**
 * Deferred data — streamed after initial render.
 */
function loadDeferredData({context}: Route.LoaderArgs) {
  const recommendedProducts = context.storefront
    .query(RECOMMENDED_PRODUCTS_QUERY)
    .catch((error: Error) => {
      console.error(error);
      return null;
    });

  return {recommendedProducts};
}

/**
 * Home page with a Konsta Navbar showing the store logo/name as the title,
 * a menu (Bars2) button on the left, and a search button on the right.
 */
export default function Homepage() {
  const {featuredCollection, recommendedProducts, shop} =
    useLoaderData<typeof loader>();
  const {open} = useAside();

  const logoTitle = shop.brand?.logo?.image ? (
    <Image
      data={shop.brand.logo.image}
      className="h-8 w-auto object-contain"
      sizes="200px"
      alt={shop.name}
      fetchPriority="high"
      loading="eager"
    />
  ) : (
    <span className="font-semibold">{shop.name}</span>
  );

  return (
    <Page>
      <Navbar
        title={logoTitle}
        centerTitle
        left={
          <button
            className="flex items-center justify-center ios:size-11"
            onClick={() => open('mobile')}
            aria-label="Open menu"
          >
            <Bars2Icon className="size-6" />
          </button>
        }
        right={
          <button
            className="flex items-center justify-center ios:size-11"
            onClick={() => open('search')}
            aria-label="Search"
          >
            <MagnifyingGlassIcon className="size-6" />
          </button>
        }
      />
      <FeaturedCollection collection={featuredCollection} />
      <RecommendedProducts products={recommendedProducts} />
    </Page>
  );
}

function FeaturedCollection({
  collection,
}: {
  collection: FeaturedCollectionFragment;
}) {
  if (!collection) return null;
  const image = collection?.image;
  return (
    <Link
      className="featured-collection"
      to={`/collections/${collection.handle}`}
    >
      {image && (
        <div className="featured-collection-image">
          <Image data={image} sizes="100vw" />
        </div>
      )}
      <h1>{collection.title}</h1>
    </Link>
  );
}

function RecommendedProducts({
  products,
}: {
  products: Promise<RecommendedProductsQuery | null>;
}) {
  return (
    <div className="recommended-products">
      <h2>Recommended Products</h2>
      <Suspense fallback={<div>Loading...</div>}>
        <Await resolve={products}>
          {(response) => (
            <div className="recommended-products-grid">
              {response
                ? response.products.nodes.map((product) => (
                    <ProductItem key={product.id} product={product} />
                  ))
                : null}
            </div>
          )}
        </Await>
      </Suspense>
      <br />
    </div>
  );
}

// ─── GraphQL Queries ──────────────────────────────────────────────────────────

const SHOP_QUERY = `#graphql
  query HomeShop($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    shop {
      name
      brand {
        logo {
          image {
            url
            altText
            width
            height
          }
        }
      }
    }
  }
` as const;

const FEATURED_COLLECTION_QUERY = `#graphql
  fragment FeaturedCollection on Collection {
    id
    title
    image {
      id
      url
      altText
      width
      height
    }
    handle
  }
  query FeaturedCollection($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    collections(first: 1, sortKey: UPDATED_AT, reverse: true) {
      nodes {
        ...FeaturedCollection
      }
    }
  }
` as const;

const RECOMMENDED_PRODUCTS_QUERY = `#graphql
  fragment RecommendedProduct on Product {
    id
    title
    handle
    priceRange {
      minVariantPrice {
        amount
        currencyCode
      }
    }
    featuredImage {
      id
      url
      altText
      width
      height
    }
  }
  query RecommendedProducts ($country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    products(first: 4, sortKey: UPDATED_AT, reverse: true) {
      nodes {
        ...RecommendedProduct
      }
    }
  }
` as const;
