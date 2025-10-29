/**
 * @param {Route.LoaderArgs}
 */
export async function loader({request, context}) {
  try {
    const countryCode = context.storefront?.i18n?.country;
    const language = context.storefront?.i18n?.language;
    const env = context.env || {};
    const requestUrl = new URL(request.url);
    const intendedRedirectUri = `${requestUrl.origin}/account/authorize`;
    const intendedBase =
      env.PUBLIC_CUSTOMER_ACCOUNT_API_URL || env.CUSTOMER_ACCOUNT_API_URL;

    console.info('[account.login] start', {
      requestUrl: request.url,
      countryCode,
      language,
      PUBLIC_CUSTOMER_ACCOUNT_API_URL: env.PUBLIC_CUSTOMER_ACCOUNT_API_URL,
      PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID: env.PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID,
      PUBLIC_STORE_DOMAIN: env.PUBLIC_STORE_DOMAIN,
      CUSTOMER_ACCOUNT_API_URL: env.CUSTOMER_ACCOUNT_API_URL,
      CUSTOMER_ACCOUNT_API_CLIENT_ID: env.CUSTOMER_ACCOUNT_API_CLIENT_ID,
      intendedBase,
      intendedRedirectUri,
    });

    let response = await context.customerAccount.login({
      countryCode,
    });

    const location = response.headers?.get?.('Location');
    if (location) {
      try {
        const loc = new URL(location);
        const pathParts = loc.pathname.split('/').filter(Boolean);
        const pathInfo = {
          hostname: loc.hostname,
          pathname: loc.pathname,
          pathParts,
          segmentAfterAuthentication: pathParts[1], // expected store segment
        };
        const qp = Object.fromEntries(loc.searchParams.entries());
        const missing = Object.entries({
          client_id: !!qp.client_id,
          scope: !!qp.scope,
          response_type: !!qp.response_type,
          redirect_uri: !!qp.redirect_uri,
          state: !!qp.state,
          nonce: !!qp.nonce,
          ui_locales: !!qp.ui_locales,
          region_country: !!qp.region_country,
          code_challenge: !!qp.code_challenge,
          code_challenge_method: !!qp.code_challenge_method,
        })
          .filter(([, v]) => !v)
          .map(([k]) => k);

        console.info('[account.login] response', {
          status: response.status,
          redirectLocation: location,
          pathInfo,
          queryParams: qp,
          missingQueryParams: missing,
        });
      } catch (e) {
        console.error('[account.login] parse redirect failed', e);
      }
    } else {
      console.info('[account.login] response', {status: response.status});
    }

    // Defensive fix: if the redirect contains '/authentication/undefined', rebuild path with intended store segment
    if (location && location.includes('/authentication/undefined')) {
      const base = intendedBase;
      if (base) {
        try {
          const locUrl = new URL(location);
          const baseUrl = new URL(base);
          const baseParts = baseUrl.pathname.split('/').filter(Boolean);
          const storeSegment = baseParts[1]; // expected ['authentication', '<segment>']

          if (storeSegment && storeSegment !== 'undefined') {
            // Rebuild pathname preserving host and query
            locUrl.pathname = `/authentication/${storeSegment}/oauth/authorize`;
            const fixed = locUrl.toString();
            console.warn('[account.login] fixed redirectLocation', {
              fixed,
              usedStoreSegment: storeSegment,
            });
            response = new Response(null, {
              status: 302,
              headers: {Location: fixed},
            });
          } else {
            console.error('[account.login] cannot fix: invalid storeSegment from intendedBase', {
              intendedBase,
              baseParts,
            });
          }
        } catch (e) {
          console.error('[account.login] rewrite failed', e);
        }
      }
    }

    return response;
  } catch (error) {
    console.error('[account.login] error', error);
    throw error;
  }
}

/** @typedef {import('./+types/account_.login').Route} Route */
/** @typedef {import('@shopify/remix-oxygen').SerializeFrom<typeof loader>} LoaderReturnData */
