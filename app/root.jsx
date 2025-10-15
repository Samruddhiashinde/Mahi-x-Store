import {Analytics, getShopAnalytics, useNonce} from '@shopify/hydrogen';
import {
  Outlet,
  useRouteError,
  isRouteErrorResponse,
  Links,
  Meta,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from 'react-router';
import {useEffect} from 'react';
import favicon from '~/assets/favicon.svg';
import {FOOTER_QUERY, HEADER_QUERY} from '~/lib/fragments';
import resetStyles from '~/styles/reset.css?url';
import appStyles from '~/styles/app.css?url';
import tailwindCss from './styles/tailwind.css?url';
import {PageLayout} from './components/PageLayout';

export const shouldRevalidate = ({formMethod, currentUrl, nextUrl}) => {
  if (formMethod && formMethod !== 'GET') return true;
  if (currentUrl.toString() === nextUrl.toString()) return true;
  return false;
};

export function links() {
  return [
    {rel: 'preconnect', href: 'https://cdn.shopify.com'},
    {rel: 'preconnect', href: 'https://shop.app'},
    {rel: 'preconnect', href: 'https://www.googletagmanager.com'},
    {rel: 'icon', type: 'image/svg+xml', href: favicon},
  ];
}

export async function loader(args) {
  const deferredData = loadDeferredData(args);
  const criticalData = await loadCriticalData(args);
  const {storefront, env, customerAccount} = args.context;

  // Use fixed GTM ID as requested
  const gtmId = 'GTM-KXP347RQ';
  // Get user email for analytics
  const userEmail = customerAccount?.email || null;

  console.log('========================================');
  console.log('🔍 GTM Debug - Server Loader');
  console.log('GTM ID:', gtmId);
  console.log('All PUBLIC env vars:', Object.keys(env).filter(k => k.startsWith('PUBLIC')));
  console.log('========================================');

  return {
    ...deferredData,
    ...criticalData,
    publicStoreDomain: env.PUBLIC_STORE_DOMAIN,
    shop: getShopAnalytics({
      storefront,
      publicStorefrontId: env.PUBLIC_STOREFRONT_ID,
    }),
    consent: {
      checkoutDomain: env.PUBLIC_CHECKOUT_DOMAIN,
      storefrontAccessToken: env.PUBLIC_STOREFRONT_API_TOKEN,
      withPrivacyBanner: false,
      country: args.context.storefront.i18n.country,
      language: args.context.storefront.i18n.language,
    },
    gtmId,
    userEmail, // expose to client
  };
}

async function loadCriticalData({context}) {
  const {storefront} = context;
  const [header] = await Promise.all([
    storefront.query(HEADER_QUERY, {
      cache: storefront.CacheLong(),
      variables: {headerMenuHandle: 'main-menu'},
    }),
  ]);
  return {header};
}

function loadDeferredData({context}) {
  const {storefront, customerAccount, cart} = context;

  const footer = storefront
    .query(FOOTER_QUERY, {
      cache: storefront.CacheLong(),
      variables: {footerMenuHandle: 'footer'},
    })
    .catch(() => null);

  return {
    cart: cart.get(),
    isLoggedIn: customerAccount.isLoggedIn(),
    footer,
  };
}

function GTMDebugger({gtmId}) {
  useEffect(() => {
    console.log('========================================');
    console.log('🔍 GTM Debug - Client Side');
    console.log('GTM ID received:', gtmId);
    console.log('DataLayer exists:', typeof window.dataLayer !== 'undefined');
    if (typeof window.dataLayer !== 'undefined') {
      console.log('DataLayer contents:', window.dataLayer);
    }
    console.log('GTM loaded:', typeof window.google_tag_manager !== 'undefined');
    if (typeof window.google_tag_manager !== 'undefined') {
      console.log('GTM containers:', Object.keys(window.google_tag_manager));
    }

    const gtmScripts = Array.from(document.querySelectorAll('script'))
      .filter(s => s.src && s.src.includes('googletagmanager.com'));
    console.log('GTM scripts found:', gtmScripts.length);
    if (gtmScripts.length > 0) {
      console.log('GTM script URLs:', gtmScripts.map(s => s.src));
    }
    console.log('========================================');
  }, [gtmId]);
  return null;
}

export function Layout({children}) {
  // Use nonce supplied from server, fallback if missing
  const nonce = useNonce() || 'defaultnoncevalue123';
  const data = useRouteLoaderData('root');
  const gtmId = data?.gtmId || 'GTM-KXP347RQ';
  const hasGtmId = Boolean(gtmId && gtmId !== '');

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <link rel="stylesheet" href={tailwindCss} />
        <link rel="stylesheet" href={resetStyles} />
        <link rel="stylesheet" href={appStyles} />
        <Meta />
        <Links />
        {/* Initialize DataLayer with nonce */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{__html: `window.dataLayer = window.dataLayer || [];`}}
        />
        {/* GTM Script with nonce */}
        {hasGtmId && (
          <script
            nonce={nonce}
            dangerouslySetInnerHTML={{
              __html: `
              (function(w,d,s,l,i){
                w[l]=w[l]||[];
                w[l].push({'gtm.start': new Date().getTime(),event:'gtm.js'});
                var f=d.getElementsByTagName(s)[0],
                    j=d.createElement(s),
                    dl=l!='dataLayer'?'&l='+l:'';
                j.async=true;
                j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;
                f.parentNode.insertBefore(j,f);
              })(window,document,'script','dataLayer','${gtmId}');
              console.log('✅ GTM initialized with ID: ${gtmId}');
              `,
            }}
          />
        )}
      </head>
      <body>
        {hasGtmId && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
              height="0"
              width="0"
              style={{display: 'none', visibility: 'hidden'}}
              title="Google Tag Manager"
            />
          </noscript>
        )}
        {children}
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  const data = useRouteLoaderData('root');

  if (!data) return <Outlet />;

  return (
    <Analytics.Provider cart={data.cart} shop={data.shop} consent={data.consent}>
      <GTMDebugger gtmId={data.gtmId} />
      <PageLayout {...data}>
        <Outlet />
      </PageLayout>
    </Analytics.Provider>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  let errorMessage = 'Unknown error';
  let errorStatus = 500;

  if (isRouteErrorResponse(error)) {
    errorMessage = error?.data?.message ?? error.data;
    errorStatus = error.status;
  } else if (error instanceof Error) {
    errorMessage = error.message;
  }

  return (
    <div className="route-error">
      <h1>Oops</h1>
      <h2>{errorStatus}</h2>
      {errorMessage && (
        <fieldset>
            <pre>{errorMessage}</pre>
        </fieldset>
      )}
    </div>
  );
}

/** @typedef {LoaderReturnData} RootLoader */
/** @typedef {import('react-router').ShouldRevalidateFunction} ShouldRevalidateFunction */
/** @typedef {import('./+types/root').Route} Route */
/** @typedef {import('@shopify/remix-oxygen').SerializeFrom<typeof loader>} LoaderReturnData */
