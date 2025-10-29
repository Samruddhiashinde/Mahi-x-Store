import {createHydrogenContext} from '@shopify/hydrogen';
import {AppSession} from '~/lib/session';
import {CART_QUERY_FRAGMENT} from '~/lib/fragments';
import {getLocaleFromRequest} from '~/lib/i18n';

// Define the additional context object
const additionalContext = {
  // Additional context for custom properties, CMS clients, 3P SDKs, etc.
  // These will be available as both context.propertyName and context.get(propertyContext)
  // Example of complex objects that could be added:
  // cms: await createCMSClient(env),
  // reviews: await createReviewsClient(env),
};

/**
 * Creates Hydrogen context for React Router 7.9.x
 * Returns HydrogenRouterContextProvider with hybrid access patterns
 * @param {Request} request
 * @param {Env} env
 * @param {ExecutionContext} executionContext
 */
export async function createHydrogenRouterContext(
  request,
  env,
  executionContext,
) {
  /**
   * Open a cache instance in the worker and a custom session instance.
   */
  if (!env?.SESSION_SECRET) {
    throw new Error('SESSION_SECRET environment variable is not set');
  }

  // Attempt to derive PUBLIC_CUSTOMER_ACCOUNT_API_URL from a provided Customer Accounts URL
  // e.g. PUBLIC_CUSTOMER_ACCOUNTS_URL=https://shopify.com/93989765407/account
  // -> PUBLIC_CUSTOMER_ACCOUNT_API_URL=https://www.shopify.com/authentication/93989765407
  try {
    const providedCustomerAccountsUrl =
      env?.PUBLIC_CUSTOMER_ACCOUNTS_URL || env?.CUSTOMER_ACCOUNTS_URL;
    if (!env?.PUBLIC_CUSTOMER_ACCOUNT_API_URL && providedCustomerAccountsUrl) {
      const parsed = new URL(providedCustomerAccountsUrl);
      const pathParts = parsed.pathname.split('/').filter(Boolean);
      const storeSegment = pathParts[0];
      if (storeSegment) {
        const derivedUrl = `https://www.shopify.com/authentication/${storeSegment}`;
        env.PUBLIC_CUSTOMER_ACCOUNT_API_URL = derivedUrl;
        // Mirror to non-public variant for libraries that read non-public
        if (!env.CUSTOMER_ACCOUNT_API_URL) env.CUSTOMER_ACCOUNT_API_URL = derivedUrl;
        // Helpful log for verification
        console.info('[context] Derived PUBLIC_CUSTOMER_ACCOUNT_API_URL from PUBLIC_CUSTOMER_ACCOUNTS_URL', {
          PUBLIC_CUSTOMER_ACCOUNTS_URL: providedCustomerAccountsUrl,
          derivedPublic: env.PUBLIC_CUSTOMER_ACCOUNT_API_URL,
          derivedPrivate: env.CUSTOMER_ACCOUNT_API_URL,
        });
      }
    }
  } catch (e) {
    // ignore derivation errors and fall through to validation
  }

  // Developer-provided fallback (useful for local dev when envs are not wired)
  if (!env?.PUBLIC_CUSTOMER_ACCOUNT_API_URL) {
    const devSegment = '93989765407';
    const devUrl = `https://www.shopify.com/authentication/${devSegment}`;
    env.PUBLIC_CUSTOMER_ACCOUNT_API_URL = devUrl;
    if (!env.CUSTOMER_ACCOUNT_API_URL) env.CUSTOMER_ACCOUNT_API_URL = devUrl;
    console.warn('[context] Using DEV fallback PUBLIC_CUSTOMER_ACCOUNT_API_URL', {
      derivedPublic: env.PUBLIC_CUSTOMER_ACCOUNT_API_URL,
      derivedPrivate: env.CUSTOMER_ACCOUNT_API_URL,
    });
  }

  // Ensure client id is mirrored to non-public variant if needed
  if (env.PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID && !env.CUSTOMER_ACCOUNT_API_CLIENT_ID) {
    env.CUSTOMER_ACCOUNT_API_CLIENT_ID = env.PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID;
  }

  // Validate Customer Account environment configuration to avoid malformed OAuth URLs
  const missingEnv = [];
  if (!env?.PUBLIC_CUSTOMER_ACCOUNT_API_URL) missingEnv.push('PUBLIC_CUSTOMER_ACCOUNT_API_URL');
  if (!env?.PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID)
    missingEnv.push('PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID');
  if (!env?.PUBLIC_STORE_DOMAIN) missingEnv.push('PUBLIC_STORE_DOMAIN');

  if (missingEnv.length > 0) {
    throw new Error(
      `Missing required env for Customer Accounts: ${missingEnv.join(
        ', ',
      )}. Configure these to fix login redirect.`,
    );
  }

  const waitUntil = executionContext.waitUntil.bind(executionContext);
  const [cache, session] = await Promise.all([
    caches.open('hydrogen'),
    AppSession.init(request, [env.SESSION_SECRET]),
  ]);

  const hydrogenContext = createHydrogenContext(
    {
      env,
      request,
      cache,
      waitUntil,
      session,
      // Or detect from URL path based on locale subpath, cookies, or any other strategy
      i18n: getLocaleFromRequest(request),
      cart: {
        queryFragment: CART_QUERY_FRAGMENT,
      },
    },
    additionalContext,
  );

  // Debug: log the core pieces involved in customer account login URL construction
  try {
    const {i18n} = hydrogenContext.storefront || {};
    console.info('[context] Initialized', {
      requestUrl: request.url,
      i18n,
      PUBLIC_CUSTOMER_ACCOUNT_API_URL: env.PUBLIC_CUSTOMER_ACCOUNT_API_URL,
      PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID: env.PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID,
      PUBLIC_STORE_DOMAIN: env.PUBLIC_STORE_DOMAIN,
      CUSTOMER_ACCOUNT_API_URL: env.CUSTOMER_ACCOUNT_API_URL,
      CUSTOMER_ACCOUNT_API_CLIENT_ID: env.CUSTOMER_ACCOUNT_API_CLIENT_ID,
    });
  } catch (e) {
    // swallow logging errors
  }

  return hydrogenContext;
}

/** @typedef {Class<additionalContext>} AdditionalContextType */
