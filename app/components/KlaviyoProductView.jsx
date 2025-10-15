import {useEffect} from 'react';

export function KlaviyoProductView({ product, userEmail }) {
  useEffect(() => {
    if (window._klOnsite && product) {
      if (userEmail) {
        window._klOnsite.push(['identify', { email: userEmail }]);
      }

      window._klOnsite.push(['track', 'Viewed Product', {
        product_id: product.id,
        item_name: product.title,
        value: product.price,
        quantity: 1,
        variant_id: product.variantId,
        item_brand: product.vendor,
        item_category: product.productType,
        price: product.price,
        currency: product.currency || 'USD',
      }]);
    }
  }, [
    product?.id,
    product?.title,
    product?.price,
    product?.variantId,
    product?.vendor,
    product?.productType,
    product?.currency,
    userEmail,
  ]);

  return null;
}
