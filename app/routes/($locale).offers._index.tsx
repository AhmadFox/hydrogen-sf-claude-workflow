import {
  GiftIcon,
  TagIcon,
  ReceiptPercentIcon,
  Bars2Icon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import {Page, Navbar} from 'konsta/react';
import {useAside} from '~/components/Aside';

export const meta = () => {
  return [
    {title: 'Offers & Deals | Exclusive Discounts'},
    {name: 'description', content: 'Browse our latest offers, deals, and exclusive discounts.'},
  ];
};

export async function loader() {
  return {};
}

/**
 * Offers index page — placeholder for promotions and deals listing.
 * Navbar: "Offers & Deals" title | Bars2 menu left | Search right.
 */
export default function OffersIndexPage() {
  const {open} = useAside();

  return (
    <Page>
      <Navbar
        title="Offers & Deals"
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
      <main className="flex flex-col items-center justify-center min-h-[60vh] gap-6 px-6 text-center">
        <div className="flex items-center gap-4">
          <GiftIcon
            className="size-12 text-primary opacity-35"
            strokeWidth={1}
            aria-hidden="true"
          />
          <TagIcon
            className="size-14 text-primary opacity-50"
            strokeWidth={1}
            aria-hidden="true"
          />
          <ReceiptPercentIcon
            className="size-12 text-primary opacity-35"
            strokeWidth={1}
            aria-hidden="true"
          />
        </div>
        <h1 className="text-2xl font-semibold">Offers &amp; Deals</h1>
        <p className="text-sm text-gray-500 max-w-xs">
          Exclusive promotions and discounts are on their way. Stay tuned for
          the best deals curated just for you.
        </p>
      </main>
    </Page>
  );
}
