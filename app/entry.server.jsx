import {ServerRouter} from 'react-router';
import {isbot} from 'isbot';
import {renderToReadableStream} from 'react-dom/server';
import {createContentSecurityPolicy} from '@shopify/hydrogen';

export default async function handleRequest(
  request,
  responseStatusCode,
  responseHeaders,
  reactRouterContext,
  context,
) {
  const {nonce, NonceProvider} = createContentSecurityPolicy({
    shop: {
      checkoutDomain: context.env.PUBLIC_CHECKOUT_DOMAIN,
      storeDomain: context.env.PUBLIC_STORE_DOMAIN,
    },
  });

  // Ensure the nonce is never "null" or undefined
  const validNonce = nonce || context.env.PUBLIC_CSP_NONCE || 'defaultnoncevalue123';

  const header =
    `default-src 'self'; ` +
    // CSP with nonce inline script allowed with strict-dynamic
    `script-src 'nonce-${validNonce}' 'strict-dynamic' https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://cdn.shopify.com https://cdn.shopify.com/shopifycloud https://static.klaviyo.com https://static-tracking.klaviyo.com; ` +
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.shopify.com https://tagmanager.google.com; ` +
    `img-src 'self' data: blob: https: http:; ` +
    `connect-src 'self' https://cdn.shopify.com https://monorail-edge.shopifysvc.com https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://region1.google-analytics.com https://region1.analytics.google-analytics.com https://stats.g.doubleclick.net ${context.env.PUBLIC_STORE_DOMAIN} https: wss: ws: http://localhost:* ws://localhost:* ws://127.0.0.1:* ws://*.tryhydrogen.dev:*; ` +
    `frame-src https://www.googletagmanager.com https://*.google.com https://*.doubleclick.net; ` +
    `font-src 'self' data: https://fonts.gstatic.com; ` +
    `object-src 'none'; ` +
    `base-uri 'self'; ` +
    `form-action 'self';`;

  const body = await renderToReadableStream(
    <NonceProvider nonce={validNonce}>
      <ServerRouter context={reactRouterContext} url={request.url} nonce={validNonce} />
    </NonceProvider>,
    {
      nonce: validNonce,
      signal: request.signal,
      onError(error) {
        console.error(error);
        responseStatusCode = 500;
      },
    },
  );

  if (isbot(request.headers.get('user-agent'))) {
    await body.allReady;
  }

  responseHeaders.set('Content-Type', 'text/html');
  responseHeaders.set('Content-Security-Policy', header);

  return new Response(body, {
    headers: responseHeaders,
    status: responseStatusCode,
  });
}

/** @typedef {import('@shopify/hydrogen').HydrogenRouterContextProvider} HydrogenRouterContextProvider */
/** @typedef {import('react-router').EntryContext} EntryContext */
