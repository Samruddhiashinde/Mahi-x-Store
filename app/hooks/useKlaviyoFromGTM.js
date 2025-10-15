import {useEffect} from 'react';

export function useKlaviyoFromGTM() {
  useEffect(() => {
    function handleDataLayerPush(event) {
      const detail = event.detail;
      if (detail.event === 'viewed_product' && window._klOnsite) {
        const product = detail.ecommerce.items[0];
        const userEmail = detail.userEmail;
        if (userEmail) {
          window._klOnsite.push(['identify', {email: userEmail}]);
        }
        window._klOnsite.push(['track', 'Viewed Product', {
          product_id: product.item_id,
          item_name: product.item_name,
          value: product.price,
          quantity: 1,
          variant_id: product.item_variant,
          item_brand: product.item_brand,
          item_category: product.item_category,
          price: product.price,
          currency: detail.currency || 'USD',
        }]);
      }
    }
    window.addEventListener('dataLayerPush', handleDataLayerPush);
    return () => {
      window.removeEventListener('dataLayerPush', handleDataLayerPush);
    };
  }, []);
}
