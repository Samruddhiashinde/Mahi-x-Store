import {useEffect, useRef} from 'react';

export function GTMProductDataLayer({product, userEmail}) {
  const hasPushed = useRef(false);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.dataLayer &&
      !hasPushed.current &&
      product
    ) {
      const eventObj = {
        event: 'viewed_product',
        ecommerce: {
          items: [
            {
              item_id: product.id,
              item_name: product.title,
              price: product.price,
              item_brand: product.vendor,
              item_category: product.productType,
              item_variant: product.variantId,
            },
          ],
        },
        currency: product.currency || 'USD', // Pass currency
        userEmail: userEmail || null,
      };
      window.dataLayer.push(eventObj);
      window.dispatchEvent(new CustomEvent('dataLayerPush', {detail: eventObj}));
      hasPushed.current = true;
    }
  }, [
    product?.id,
    product?.title,
    product?.price,
    product?.vendor,
    product?.productType,
    product?.variantId,
    product?.currency,
    userEmail,
  ]);
  return null;
}
