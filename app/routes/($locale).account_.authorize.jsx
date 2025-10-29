/**
 * @param {Route.LoaderArgs}
 */
export async function loader({request, context}) {
  try {
    const reqUrl = new URL(request.url);
    console.info('[account.authorize] start', {
      requestUrl: request.url,
      queryParams: Object.fromEntries(reqUrl.searchParams.entries()),
    });

    const response = await context.customerAccount.authorize();
    console.info('[account.authorize] response', {
      status: response.status,
    });

    return response;
  } catch (error) {
    console.error('[account.authorize] error', error);
    throw error;
  }
}

/** @typedef {import('./+types/account_.authorize').Route} Route */
/** @typedef {import('@shopify/remix-oxygen').SerializeFrom<typeof loader>} LoaderReturnData */
