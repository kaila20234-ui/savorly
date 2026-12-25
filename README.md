# Savorly

A React marketplace frontend with an Express API, MongoDB persistence, and Paystack payments for Nigeria.

## Local setup

1. Install Node.js 20.19+ and start MongoDB locally.
2. Copy `.env.example` to `.env`. Replace `JWT_SECRET` with a private random value of at least 32 characters. Keep `.env` local; never commit payment keys.
3. Add a Paystack test secret key to `PAYSTACK_SECRET_KEY` when ready to test checkout, seller bank onboarding, and webhooks.
4. Set the Cloudinary credentials in `.env` if you want to test profile, listing, or storefront image uploads locally.
5. Configure Paystack webhooks to call `https://your-public-api-origin/api/webhooks/paystack`. The API validates the `x-paystack-signature` using the Paystack secret key.
6. Run `npm install`, then run `npm run dev` to start the API and frontend together.
7. To create the first admin, set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` in `.env`, then run `npm run create:admin`. The script only creates a new account; it will not change an existing user.
8. To create the separate manager account, set `MANAGER_EMAIL` and a strong `MANAGER_PASSWORD` in `.env`, then run `npm run create:manager`. The script only creates a new account; it will not change an existing user.
9. For an existing database, run `npm run migrate:nigeria` to update seller-store country codes. This does not change listing prices or historical orders.

The Vite dev server proxies `/api` requests to `http://localhost:4000`. Production deployments should serve the frontend and API on the same origin or configure an explicit trusted origin and CSRF strategy before enabling cross-origin cookies.

During development, the API retries temporary MongoDB connection failures every five seconds and watches only `server/` for code changes, so dependency-file updates do not restart it. Start MongoDB locally to let the API and frontend become available.

Unexpected server failures return generic user-facing messages; validation details and stack traces are kept out of API responses. Full unexpected errors are logged server-side for diagnosis.

## Vercel, MongoDB Atlas, and Cloudinary

- Import the repository into Vercel with the Vite build command (`npm run build`) and output directory (`dist`). The catch-all function in `api/` serves the Express API, while `vercel.json` sends frontend routes to the SPA.
- Add `MONGODB_URI` using the MongoDB Atlas connection string and allow Vercel's outbound connections in the Atlas network access settings. Keep the database user limited to the required database and permissions.
- Set `JWT_SECRET` to a unique random value of at least 32 characters, `APP_ORIGIN` to the deployed HTTPS origin, and `PAYSTACK_SECRET_KEY` for live payments. Add Paystack's webhook URL as `https://your-domain/api/webhooks/paystack`.
- Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in Vercel's environment settings. Profile photos use Cloudinary's authenticated delivery type and are served through the signed-in API; menu photos and eligible seller storefront covers are public marketplace content. All uploads are validated and converted to WebP by the API before upload. The upload request limit is 4 MB.
- If profile photos were uploaded with an earlier version that stored public Cloudinary URLs, run `npm run migrate:secure-profile-images` once with the Atlas and Cloudinary environment variables set before deploying this security change. The migration changes those assets to authenticated delivery and invalidates their old CDN URLs; invalidation can take a few minutes to propagate.
- Vercel functions do not run the local API's in-process maintenance timers. Configure an external scheduler to call `GET https://your-domain/api/cron/maintenance` at least once per minute with `Authorization: Bearer <CRON_SECRET>`. Set `CRON_SECRET` to a unique random value of at least 32 characters in Vercel and the scheduler. This job expires unpaid order reservations and sends due seller plan-expiry notices; without frequent runs, reservations can remain held past their 30-minute checkout window. Vercel Hobby Cron cannot meet this interval.
- Set provider credentials separately for Preview and Production as needed. Never commit or paste secrets into source files or public channels.

## Nigeria market and payments

- New seller stores use country code `NG`; new orders are charged in NGN. Food listing and order amounts are stored in the currency's minor unit (kobo for NGN).
- Existing listing amounts are not converted: their numeric values are now interpreted as naira. Review existing menu prices before publishing. Historical orders retain their recorded currency.
- Buyer order charges are collected to the marketplace Paystack balance. Funds stay held there until the seller marks the order complete and the buyer confirms receipt; then Savorly initiates a transfer of the order total minus marketplace commission to the seller's Paystack transfer recipient. Transfer webhooks determine whether the payout succeeded.
- Seller payouts use Paystack transfer recipients. Bank account details are sent to Paystack for verification and are not persisted by Savorly. Existing sellers with legacy Paystack subaccounts must reconnect their bank account for transfers.
- This is a delayed-payout workflow using the marketplace Paystack balance, not a licensed or segregated escrow service. Confirm Paystack account eligibility, transfer requirements, sufficient balance, transfer approval settings, and legal requirements with Paystack and qualified counsel before using live payments. Automated transfers require transfer approval/OTP to be disabled in Paystack; failed transfers remain flagged for support.
- Checkout and seller payout setup require a Paystack test or live secret key. Without it, payment-related API actions return an explicit configuration error.

## Account types

- **Buyer:** Select **Buyer sign in** from the header sign-in menu, or choose **Create account** to register. Buyer sign-in is available at `/buyer/login`; it accepts buyer credentials only. After sign-in, buyers land on their account overview, with separate sidebar destinations for **Personal details**, **Order overview**, **Order history**, and **Messages & offers**. Buyers can edit their display name, save a default delivery address for checkout, and upload a profile photo (JPEG, PNG, or WebP, up to 4 MB); the server validates and re-encodes photos before uploading them to Cloudinary with authenticated delivery. On the marketplace, buyers can choose a delivery area to see only listings from sellers who offer delivery there; they can also browse all listings and choose pickup where available.
- **How it works:** Open `/how-it-works` for the standalone public page explaining discovery, messaging/negotiation, checkout, pickup, and delivery.
- **Product details:** Select a food name or **View product** from the marketplace to open its standalone `/products/:listingId` page with seller, ingredients, allergens, fulfilment options, and add-to-bag or negotiation actions.
- **Seller:** Select **Become a seller** and submit a seller application. Existing sellers select **Seller sign in** from the header sign-in menu, or use `/seller/login`; that page accepts seller credentials only. After login, select **Plans & storefront** in the seller workspace to see plans and pay. Listings stay hidden until admin approval. Approved sellers connect a Nigerian bank account through Paystack; Savorly does not store the account number.
- **Admin:** Admin registration is intentionally restricted. A marketplace owner provisions the first admin using the `.env` bootstrap settings above. Use the regular **Sign in** form; the account role automatically opens the admin dashboard. Admin **Settings** manages the administrator profile, password, and public support contact details; seller subscription pricing and features are configured separately under **Subscription plans**.
- **Admin URL:** Open `http://localhost:5173/admin` or `http://localhost:5173/admin/login` in development (or the matching production path) and sign in with the provisioned administrator account. Both paths show the dedicated admin sign-in and require the authenticated server-side admin role.
- **Manager:** The manager role is separate from admins and is not publicly registerable. Bootstrap the first manager with `MANAGER_EMAIL` and `MANAGER_PASSWORD` using `npm run create:manager`. Open `/manager` or `/manager/login` for the separate manager sign-in. Managers can create, suspend, reactivate, and delete admin accounts, and view the audit history of those actions. The `/api/manager` endpoints require the manager role; admin endpoints remain restricted to admins.
- Admins can search and suspend buyer accounts from **Buyers**, review the full paginated listing history, and see total registered listings, buyers, and sellers in **Overview**. Seller plan prices, billing cadence, and storefront feature limits are configured separately under **Subscription plans**. Admin **Settings** manages the admin account and marketplace support contacts. Buyer registration and orders remain free and unlimited. Sellers can open plans from the Overview **View plans** button or **Plans & storefront** navigation. Paid plan cards remain visible but unavailable until an admin sets a valid price and enables them. Sellers can then pay manually for one billing period or opt into automatic renewal through Paystack; they can cancel automatic renewal from the seller workspace. Plan entitlements control brand colors, cover images, layout choices, and featured menu items. Seller plan checkout requires Paystack credentials and the Paystack webhook endpoint configured above.
- The admin **Sellers** page lists approved and suspended stores with separate controls for store access and seller-account access. Store suspension hides its active listings and blocks checkout; account suspension also removes the seller's listings from public browsing and prevents seller sign-in.
- Sellers configure delivery coverage in **Settings** by listing state, city, and neighborhood/area, and set a delivery fee in naira for each area (zero means free delivery). Sellers must add at least one area before enabling delivery, and mark each eligible listing as available for delivery. Buyers see the selected seller's fee before checkout. The fee is added to the order total and Paystack charge, stored with the order, and included in the seller payout after buyer confirmation; marketplace commission remains calculated on the food subtotal. Checkout revalidates the area and fee against the seller's current settings on the server. Delivery is arranged by the seller; Savorly does not currently dispatch couriers or provide live tracking.
- Checkout presents pickup or local delivery, the item subtotal, any selected-area delivery fee, total due, and Paystack as the online payment method. Signed-in buyers see their account name/email and saved default delivery address prefilled; they can edit the address per order and optionally save a changed address for next time. Pickup has no delivery fee. When accepting a paid pickup order, the seller must provide the collection location and time window; optional directions appear with the buyer's order details. Delivery orders require the buyer's full address and a delivery area covered by the seller. Cash payment is not available.
- After Paystack confirms payment and the order is verified as awaiting seller acceptance, buyers see a thank-you confirmation page with a five-second automatic return to marketplace home and a button to return immediately. Payment remains held until the seller marks fulfillment complete and the buyer confirms receipt from **My orders**.
- Buyers can open a Savorly-branded payment receipt from paid orders, including the Paystack reference, transaction ID when available, verified payment time, itemized total, and fulfillment details. The receipt can be printed or saved to PDF from the browser.
- Buyers can start a private conversation from a listing to ask questions or negotiate. Buyers and sellers can make offers, counter, accept, or decline; active offers expire after 48 hours, and an accepted price is valid for one item and one separate checkout for 24 hours. Checkout validates and atomically consumes the accepted offer so it cannot be reused.
- Configure the production web host to serve the SPA entry point for `/admin`, `/manager`, `/manager/login`, `/how-it-works`, and `/products/:listingId` so direct navigation and refreshes resolve to the app.

## Customer support and launch review

- The Help dialog and seller **Help & complaints** page accept support requests. They are rate-limited and saved to the admin **Support inbox**, where an administrator can add a reply and update the status. The inbox displays reply-email delivery state. Configure `SMTP_URL` and `SUPPORT_FROM_EMAIL` to email replies.
- Privacy and Terms are starter copy for the current app behavior, not legal advice or launch-ready legal documents. Have them reviewed by qualified Nigerian counsel and update the contact, retention, refund, food-safety, and data-protection details before accepting real customers.
- No production Paystack credentials, real menu listings, or load-test capacity target are included in the repository. Configure these with the marketplace owner before launch. The Privacy and Terms text remains starter content and needs review by qualified Nigerian counsel.

## Commands

- `npm run dev` — API and Vite frontend together
- `npm run dev:api` — Express API with restart-on-change
- `npm run dev:web` — Vite frontend only
- `npm run start:api` — production API process
- `npm run create:admin` — create the initial admin account
- `npm run create:manager` — create the initial manager account
- `npm run migrate:nigeria` — update existing seller stores to Nigeria
- `npm run build` — frontend production build
- `npm run lint` — Oxlint
- `npm run test:api` — API unit tests
