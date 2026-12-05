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
    options: (node.options || []).map((opt) => ({
      name: opt.name,
      values: opt.values || [],
    })),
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

async function getCollectionsWithProducts(firstCollections = 12, firstProducts = 24) {
  const query = `
    query GetCollectionsWithProducts($firstCollections: Int!, $firstProducts: Int!) {
      collections(first: $firstCollections) {
        edges {
          node {
            id
            title
            handle
            description
            products(first: $firstProducts, sortKey: BEST_SELLING) {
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
        }
      }
    }
  `;
  const data = await shopifyFetch(query, { firstCollections, firstProducts });
  return (data.collections?.edges || []).map(({ node }) => ({
    id: node.id,
    title: node.title,
    handle: node.handle,
    description: node.description || '',
    products: (node.products?.edges || []).map(({ node: p }) => normalizeProductCard(p)),
  }));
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
        options {
          name
          values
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

const CART_FIELDS = `
  id
  checkoutUrl
  totalQuantity
  cost {
    subtotalAmount {
      amount
      currencyCode
    }
  }
  lines(first: 50) {
    edges {
      node {
        id
        quantity
        cost {
          totalAmount {
            amount
            currencyCode
          }
        }
        merchandise {
          ... on ProductVariant {
            id
            title
            price {
              amount
              currencyCode
            }
            product {
              title
              handle
              featuredImage {
                url
                altText
              }
            }
          }
        }
      }
    }
  }
`;

function normalizeCart(cart) {
  if (!cart) return null;
  const subtotal = Number(cart.cost?.subtotalAmount?.amount ?? 0);
  const items = (cart.lines?.edges || []).map(({ node }) => {
    const m = node.merchandise;
    const unitPrice = Number(m?.price?.amount ?? 0);
    const lineTotal = Number(node.cost?.totalAmount?.amount ?? unitPrice * node.quantity);
    return {
      lineId: node.id,
      variantId: m?.id,
      title: m?.product?.title || 'Produk',
      handle: m?.product?.handle || '',
      variantTitle: m?.title || '',
      image: m?.product?.featuredImage?.url || null,
      quantity: node.quantity,
      unitPrice,
      unitPriceFormatted: formatRupiah(unitPrice),
      lineTotal,
      lineTotalFormatted: formatRupiah(lineTotal),
    };
  });

  return {
    id: cart.id,
    checkoutUrl: cart.checkoutUrl,
    totalQuantity: cart.totalQuantity || 0,
    subtotal,
    subtotalFormatted: formatRupiah(subtotal),
    items,
  };
}

async function createCart(lines = []) {
  const query = `
    mutation CartCreate($input: CartInput!) {
      cartCreate(input: $input) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;
  const data = await shopifyFetch(query, { input: { lines } }, { useCache: false });
  const payload = data.cartCreate;
  if (payload?.userErrors?.length) {
    throw new Error(payload.userErrors.map((e) => e.message).join(', '));
  }
  return normalizeCart(payload.cart);
}

async function getCart(cartId) {
  const query = `
    query GetCart($cartId: ID!) {
      cart(id: $cartId) { ${CART_FIELDS} }
    }
  `;
  const data = await shopifyFetch(query, { cartId }, { useCache: false });
  return normalizeCart(data.cart);
}

async function addCartLines(cartId, lines) {
  const query = `
    mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
      cartLinesAdd(cartId: $cartId, lines: $lines) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;
  const data = await shopifyFetch(query, { cartId, lines }, { useCache: false });
  const payload = data.cartLinesAdd;
  if (payload?.userErrors?.length) {
    throw new Error(payload.userErrors.map((e) => e.message).join(', '));
  }
  return normalizeCart(payload.cart);
}

async function updateCartLines(cartId, lines) {
  const query = `
    mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
      cartLinesUpdate(cartId: $cartId, lines: $lines) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;
  const data = await shopifyFetch(query, { cartId, lines }, { useCache: false });
  const payload = data.cartLinesUpdate;
  if (payload?.userErrors?.length) {
    throw new Error(payload.userErrors.map((e) => e.message).join(', '));
  }
  return normalizeCart(payload.cart);
}

async function removeCartLines(cartId, lineIds) {
  const query = `
    mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
      cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
        cart { ${CART_FIELDS} }
        userErrors { field message }
      }
    }
  `;
  const data = await shopifyFetch(query, { cartId, lineIds }, { useCache: false });
  const payload = data.cartLinesRemove;
  if (payload?.userErrors?.length) {
    throw new Error(payload.userErrors.map((e) => e.message).join(', '));
  }
  return normalizeCart(payload.cart);
}

async function createCheckoutCart(lines) {
  return createCart(lines);
}

module.exports = {
  shopifyFetch,
  formatRupiah,
  normalizeProductCard,
  normalizeProductDetail,
  getProducts,
  getCollectionsWithProducts,
  getProductByHandle,
  createCheckoutCart,
  createCart,
  getCart,
  addCartLines,
  updateCartLines,
  removeCartLines,
};
