import {GiftIcon, TagIcon, ReceiptPercentIcon} from '@heroicons/react/24/outline';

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
 * Displays the three offer-related icons (Gift, Tag, Percent) as a preview.
 */
export default function OffersIndexPage() {
  return (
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
        Exclusive promotions and discounts are on their way. Stay tuned for the
        best deals curated just for you.
      </p>
    </main>
  );
}
