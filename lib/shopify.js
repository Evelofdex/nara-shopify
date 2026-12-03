const SHOPIFY_DOMAIN = process.env.SHOPIFY_STORE_DOMAIN;
const STOREFRONT_TOKEN = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
const API_VERSION = process.env.SHOPIFY_API_VERSION || '2025-01';

const CACHE_TTL_MS = 60 * 1000;
const queryCache = new Map();

// Sesuaikan namespace & key metafield sesuai konfigurasi di Shopify Admin
const PRODUCT_METAFIELDS = [
  {
    namespace: process.env.SHOPIFY_METAFIELD_1_NS || 'custom',
    key: process.env.SHOPIFY_METAFIELD_1_KEY || 'detail_1',
  },
  {
    namespace: process.env.SHOPIFY_METAFIELD_2_NS || 'custom',
    key: process.env.SHOPIFY_METAFIELD_2_KEY || 'detail_2',
  },
];

const rupiahs = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

function formatRupiah(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return rupiahs.format(0);
  return rupiahs.format(num);
}

function isConfigured() {
  return (
    SHOPIFY_DOMAIN &&
    STOREFRONT_TOKEN &&
    !SHOPIFY_DOMAIN.includes('your-store') &&
    !STOREFRONT_TOKEN.includes('your-storefront')
  );
}

/**
 * Execute a GraphQL query against the Shopify Storefront API with 60s in-memory cache.
 */
async function shopifyFetch(query, variables = {}, { useCache = true } = {}) {
  if (!isConfigured()) {
    throw new Error('Kredensial Shopify belum dikonfigurasi di .env');
  }

  const isMutation = query.trim().startsWith('mutation');
  const shouldCache = useCache && !isMutation;
  const cacheKey = shouldCache ? JSON.stringify({ query, variables }) : null;

  if (shouldCache) {
    const cached = queryCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }
  }

  const endpoint = `https://${SHOPIFY_DOMAIN}/api/${API_VERSION}/graphql.json`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': STOREFRONT_TOKEN,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    throw new Error(`Shopify API error: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(json.errors.map((e) => e.message).join(', '));
  }

  if (shouldCache) {
    queryCache.set(cacheKey, {
      data: json.data,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }

  return json.data;
}

function normalizeProductCard(node) {
  const minPrice = node.priceRange?.minVariantPrice;
  return {
    id: node.id,
    title: node.title,
    handle: node.handle,
    description: node.description || '',
    image: node.featuredImage
      ? {
          url: node.featuredImage.url,
          alt: node.featuredImage.altText || node.title,
        }
      : null,
    price: minPrice ? Number(minPrice.amount) : 0,
    priceFormatted: formatRupiah(minPrice?.amount ?? 0),
    currencyCode: minPrice?.currencyCode || 'IDR',
  };
}

function normalizeProductDetail(node) {
  if (!node) return null;

  const variants = (node.variants?.edges || []).map(({ node: v }) => ({
    id: v.id,
    title: v.title,
    availableForSale: Boolean(v.availableForSale),
    price: Number(v.price?.amount ?? 0),
    priceFormatted: formatRupiah(v.price?.amount ?? 0),
    currencyCode: v.price?.currencyCode || 'IDR',
    selectedOptions: (v.selectedOptions || []).map((opt) => ({
      name: opt.name,
      value: opt.value,
    })),
  }));

  const metafields = (node.metafields || [])
    .filter(Boolean)
    .map((mf) => ({
      namespace: mf.namespace,
      key: mf.key,
      value: mf.value,
      type: mf.type,
    }));

  const images = (node.images?.edges || []).map(({ node: img }) => ({
    url: img.url,
    alt: img.altText || node.title,
  }));

  const defaultVariant = variants[0] || null;

  return {
    id: node.id,
    title: node.title,
    handle: node.handle,
    description: node.description || '',
    descriptionHtml: node.descriptionHtml || '',
    image: node.featuredImage
      ? {
          url: node.featuredImage.url,
          alt: node.featuredImage.altText || node.title,
        }
      : images[0] || null,
    images,
    price: defaultVariant ? defaultVariant.price : 0,
    priceFormatted: defaultVariant ? defaultVariant.priceFormatted : formatRupiah(0),
    variants,
    metafields,
  };
}

async function getProducts(first = 24) {
  const query = `
    query GetProducts($first: Int!) {
      products(first: $first) {
        edges {
          node {
            id
            title
            handle
            description
            featuredImage {
              url
              altText
            }
            priceRange {
              minVariantPrice {
                amount
                currencyCode
              }
            }
          }
        }
      }
    }
  `;
  const data = await shopifyFetch(query, { first });
  return (data.products?.edges || []).map(({ node }) => normalizeProductCard(node));
}

async function getProductByHandle(handle) {
  const query = `
    query GetProductByHandle($handle: String!, $identifiers: [HasMetafieldsIdentifier!]!) {
      product(handle: $handle) {
        id
        title
        handle
        description
        descriptionHtml
        featuredImage {
          url
          altText
        }
        images(first: 6) {
          edges {
            node {
              url
              altText
            }
          }
        }
        variants(first: 20) {
          edges {
            node {
              id
              title
              availableForSale
              selectedOptions {
                name
                value
              }
              price {
                amount
                currencyCode
              }
            }
          }
        }
        metafields(identifiers: $identifiers) {
          namespace
          key
          value
          type
        }
      }
    }
  `;
  const data = await shopifyFetch(query, {
    handle,
    identifiers: PRODUCT_METAFIELDS,
  });
  return normalizeProductDetail(data.product);
}

async function createCheckoutCart(lines) {
  const query = `
    mutation CartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart {
          id
          checkoutUrl
        }
        userErrors {
          field
          message
        }
      }
    }
  `;
  const data = await shopifyFetch(
    query,
    { input: { lines } },
    { useCache: false }
  );

  const payload = data.cartCreate;
  if (payload?.userErrors?.length) {
    throw new Error(payload.userErrors.map((e) => e.message).join(', '));
  }
  if (!payload?.cart?.checkoutUrl) {
    throw new Error('Gagal membuat checkout URL dari Shopify.');
  }

  return {
    id: payload.cart.id,
    checkoutUrl: payload.cart.checkoutUrl,
  };
}

module.exports = {
  shopifyFetch,
  formatRupiah,
  normalizeProductCard,
  normalizeProductDetail,
  getProducts,
  getProductByHandle,
  createCheckoutCart,
};
