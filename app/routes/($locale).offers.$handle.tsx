import {TagIcon} from '@heroicons/react/24/outline';
import {useNavigate} from 'react-router';
import {Page, Navbar, NavbarBackLink} from 'konsta/react';

export const meta = () => {
  return [
    {title: 'Offer Details | Exclusive Deal'},
    {name: 'description', content: 'View the details of this exclusive offer.'},
  ];
};

export async function loader() {
  return {};
}

/**
 * Offer detail page — placeholder for a single offer/deal view.
 * The bottom ToolBar is always hidden on this route (detail view pattern).
 * Navbar: "Offer Details" title | NavbarBackLink left (navigate -1).
 */
export default function OfferDetailPage() {
  const navigate = useNavigate();

  return (
    <Page>
      <Navbar
        title="Offer Details"
        centerTitle
        left={
          <NavbarBackLink
            onClick={() => void navigate(-1)}
            showText={false}
          />
        }
      />
      <main className="flex flex-col items-center justify-center min-h-[60vh] gap-6 px-6 text-center">
        <TagIcon
          className="size-16 text-primary opacity-40"
          strokeWidth={1}
          aria-hidden="true"
        />
        <h1 className="text-2xl font-semibold">Offer Details</h1>
        <p className="text-sm text-gray-500 max-w-xs">
          This offer detail page is coming soon. Check back later for exclusive
          deals and promotions.
        </p>
      </main>
    </Page>
  );
}
