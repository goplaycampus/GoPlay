import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccountOrderProgress,
  buildOrderShippingMilestones,
  buildSalesReportCsv,
  buildSalesReportFilename,
  calculateCartTotals,
  calculateDiscountPct,
  calculateFinancialSummary,
  calculateGrossMarginPct,
  calculateLandedCost,
  calculateSalesReport,
  calculateSupplierWeightedScore,
  computeShopFilterFacets,
  escapeCsvCell,
  extractProductTags,
  filterAndSortShopProducts,
  formatBDT,
  formatSalesPeriodLabel,
  getCartUpsellSuggestions,
  getCatalogPriceBounds,
  getComplementaryProducts,
  getRecommendedProductsForHistory,
  isValidNewsletterEmail,
  computeProductReviewSummary,
  mergeUniqueReviews,
  normalizeBangladeshPhone,
  parseStoredNewsletterSubscribers,
  parseStoredProductIds,
  RECENTLY_VIEWED_LIMIT,
  recordRecentlyViewedProductId,
  resolveInitialTheme,
  resolveRecentlyViewedProducts,
  subscribeNewsletterEmail,
  toggleThemeMode,
  unsubscribeNewsletterEmail,
  validateBangladeshPhone,
  validateGiftCardForRedemption,
  validateReviewInput,
} from './commerce';
import type { CartItem, Coupon, Expense, GiftCard, Order, Product, Review } from '../types';

test('Bangladesh phone validation accepts standard 01X and +8801X formats', () => {
  assert.equal(validateBangladeshPhone('01711223344'), true);
  assert.equal(validateBangladeshPhone('+880 1812-345678'), true);
  assert.equal(validateBangladeshPhone('8801911223344'), true);
  assert.equal(validateBangladeshPhone('01211223344'), false);
  assert.equal(validateBangladeshPhone('017112233'), false);
  assert.equal(normalizeBangladeshPhone('01711-223344'), '+8801711223344');
});

test('BDT formatting renders clean tabular currency string', () => {
  assert.equal(formatBDT(1850), '৳1,850');
  assert.equal(formatBDT(150000), '৳150,000');
});

test('Landed cost and gross margin calculations follow Blueprint formula', () => {
  const landed = calculateLandedCost(1200, 80, 120, 40);
  assert.equal(landed, 1440);
  assert.equal(calculateGrossMarginPct(1800, landed), 20.0);
});

test('Supplier weighted scorecard derives Preferred, Backup, and Do Not Use statuses', () => {
  const preferred = calculateSupplierWeightedScore({
    authenticityDocs: 5,
    priceMargin: 4,
    productQuality: 5,
    availabilityConsistency: 4,
    deliveryReliability: 4,
    returnWarranty: 4,
  });
  assert.equal(preferred.score, 4.45);
  assert.equal(preferred.status, 'Preferred');

  const backup = calculateSupplierWeightedScore({
    authenticityDocs: 3,
    priceMargin: 3,
    productQuality: 4,
    availabilityConsistency: 3,
    deliveryReliability: 3,
    returnWarranty: 3,
  });
  assert.equal(backup.status, 'Backup');

  const reject = calculateSupplierWeightedScore({
    authenticityDocs: 2,
    priceMargin: 2,
    productQuality: 2,
    availabilityConsistency: 2,
    deliveryReliability: 2,
    returnWarranty: 2,
  });
  assert.equal(reject.status, 'Do Not Use');
});

test('Cart totals compute discounts, free delivery threshold, and mixed order types', () => {
  const items: CartItem[] = [
    {
      productId: 'p1',
      sku: 'GPL-CRI-BAT-001',
      name: 'Kashmir Willow Bat',
      brand: 'GoPlay Pro',
      image: '',
      unitPrice: 2000,
      quantity: 2,
      selectedSize: 'SH',
      selectedColor: 'Natural',
      availabilityStatus: 'In Stock',
      deliveryEstimate: '2-3 days',
    },
  ];
  const coupon: Coupon = {
    id: 'c1',
    code: 'GOPLAY10',
    discountType: 'percent',
    value: 10,
    minOrderAmount: 1000,
    active: true,
    description: '10% off',
  };

  const result = calculateCartTotals(items, 'Dhaka', 'Dhaka Metro', coupon);
  assert.equal(result.subtotal, 4000);
  assert.equal(result.discountAmount, 400);
  assert.equal(result.deliveryCharge, 0); // 3600 >= 3500 threshold
  assert.equal(result.totalAmount, 3600);
  assert.equal(result.orderType, 'Ready Stock');
  assert.equal(result.couponApplied, true);
});

test('Financial summary separates pre-order advances from earned revenue and avoids double-counting inventory purchases', () => {
  const orders: Order[] = [
    {
      id: 'o1',
      orderNumber: 'ORD-GPL-101',
      shippingAddress: {
        fullName: 'Test',
        phone: '+8801711223344',
        division: 'Dhaka',
        district: 'Dhaka Metro',
        upazila: 'Dhanmondi',
        fullAddress: 'House 10',
      },
      items: [
        {
          productId: 'p1',
          sku: 'GPL-CRI-BAT-001',
          name: 'Bat',
          brand: 'Brand',
          quantity: 1,
          selectedSize: 'SH',
          selectedColor: 'Natural',
          unitPrice: 2000,
          purchaseCostSnapshot: 1400,
          availabilityStatus: 'In Stock',
        },
      ],
      orderType: 'Ready Stock',
      subtotal: 2000,
      discountAmount: 0,
      deliveryCharge: 70,
      totalAmount: 2070,
      paymentMethod: 'Cash on Delivery',
      paymentStatus: 'COD Upon Delivery',
      status: 'Confirmed',
      estimatedDeliveryPeriod: '2-3 days',
      statusHistory: [],
      createdAt: '2026-11-20T10:00:00Z',
      updatedAt: '2026-11-20T10:00:00Z',
    },
    {
      id: 'o2',
      orderNumber: 'ORD-GPL-102',
      shippingAddress: {
        fullName: 'Test 2',
        phone: '+8801811223344',
        division: 'Sylhet',
        district: 'Sylhet',
        upazila: 'Sylhet Sadar',
        fullAddress: 'Kumargaon',
      },
      items: [
        {
          productId: 'p2',
          sku: 'GPL-BAD-RKT-001',
          name: 'Racket',
          brand: 'Brand',
          quantity: 1,
          selectedSize: '4U',
          selectedColor: 'Black',
          unitPrice: 5000,
          purchaseCostSnapshot: 3800,
          availabilityStatus: 'Pre-order',
        },
      ],
      orderType: 'Pre-order',
      subtotal: 5000,
      discountAmount: 0,
      deliveryCharge: 130,
      totalAmount: 5130,
      paymentMethod: 'Manual Payment Verification',
      paymentStatus: 'Verified',
      status: 'Supplier Processing',
      preOrderStatus: 'Supplier Processing',
      estimatedDeliveryPeriod: '10-14 days',
      statusHistory: [],
      createdAt: '2026-11-21T10:00:00Z',
      updatedAt: '2026-11-21T10:00:00Z',
    },
  ];

  const expenses: Expense[] = [
    {
      id: 'e1',
      date: '2026-11-20',
      category: 'Product Purchasing',
      description: 'Batch restock',
      amount: 10000,
      recordedBy: 'Admin',
      createdAt: '2026-11-20T09:00:00Z',
    },
    {
      id: 'e2',
      date: '2026-11-20',
      category: 'Packaging',
      description: 'Boxes & tape',
      amount: 300,
      recordedBy: 'Admin',
      createdAt: '2026-11-20T09:00:00Z',
    },
  ];

  const products: Product[] = [
    {
      id: 'p1',
      sku: 'GPL-CRI-BAT-001',
      name: 'Bat',
      nameBn: 'ব্যাট',
      brand: 'Brand',
      category: 'cricket',
      categoryLabel: 'Cricket',
      model: 'M1',
      description: 'Desc',
      descriptionBn: 'বিবরণ',
      specifications: [],
      images: [],
      sizes: ['SH'],
      colors: ['Natural'],
      sellingPrice: 2000,
      purchaseCost: 1400,
      stockQuantity: 3,
      reorderPoint: 4,
      inventoryClass: 'A',
      availabilityStatus: 'In Stock',
      deliveryEstimate: '2-3 days',
      warrantyInfo: 'None',
      returnEligibility: '7 days',
      countryOfOrigin: 'Pakistan',
      weightDimensions: '1.2 kg',
      updatedAt: '2026-11-20',
    },
  ];

  const summary = calculateFinancialSummary(orders, expenses, products);
  assert.equal(summary.earnedRevenue, 2070);
  assert.equal(summary.heldPreOrderAdvances, 5130);
  assert.equal(summary.estimatedCOGS, 1400);
  assert.equal(summary.operatingExpenses, 300);
  assert.equal(summary.grossProfit, 670);
  assert.equal(summary.estimatedOperatingProfit, 370);
  assert.equal(summary.inventoryCostValue, 4200);
  assert.equal(summary.lowStockCount, 1);
  assert.equal(summary.pendingPreOrdersCount, 1);
});

test('Sales report handles empty orders cleanly', () => {
  const report = calculateSalesReport([], []);
  assert.equal(report.totalMatchingOrders, 0);
  assert.equal(report.activeOrderCount, 0);
  assert.equal(report.grossOrderVolume, 0);
  assert.equal(report.averageOrderValue, 0);
  assert.equal(report.cancellationRatePct, 0);
  assert.deepEqual(report.dailySeries, []);
  assert.deepEqual(report.topCategories, []);
  assert.deepEqual(report.topProducts, []);
});

test('Sales report aggregates daily revenue, AOV, top categories (with SKU fallback), divisions, and filters', () => {
  const products: Product[] = [
    {
      id: 'p1',
      sku: 'GPL-CRI-BAT-001',
      name: 'Kashmir Willow Bat',
      nameBn: 'ব্যাট',
      brand: 'GoPlay Pro',
      category: 'cricket',
      categoryLabel: 'Cricket',
      model: 'KW-1',
      description: 'Bat',
      descriptionBn: 'ব্যাট',
      specifications: [],
      images: [],
      sizes: ['SH'],
      colors: ['Natural'],
      sellingPrice: 2500,
      stockQuantity: 10,
      reorderPoint: 3,
      inventoryClass: 'A',
      availabilityStatus: 'In Stock',
      deliveryEstimate: '2-3 days',
      warrantyInfo: 'None',
      returnEligibility: '7 days',
      countryOfOrigin: 'Pakistan',
      weightDimensions: '1.2 kg',
      updatedAt: '2026-11-20',
    },
  ];

  const makeOrder = (overrides: Partial<Order>): Order => ({
    id: 'o-default',
    orderNumber: 'ORD-GPL-000',
    shippingAddress: {
      fullName: 'Customer',
      phone: '+8801711223344',
      division: 'Dhaka',
      district: 'Dhaka Metro',
      upazila: 'Gulshan',
      fullAddress: 'Road 1',
    },
    items: [],
    orderType: 'Ready Stock',
    subtotal: 0,
    discountAmount: 0,
    deliveryCharge: 0,
    totalAmount: 0,
    paymentMethod: 'Cash on Delivery',
    paymentStatus: 'COD Upon Delivery',
    status: 'Confirmed',
    estimatedDeliveryPeriod: '2-3 days',
    statusHistory: [],
    createdAt: '2026-11-21T10:00:00Z',
    updatedAt: '2026-11-21T10:00:00Z',
    ...overrides,
  });

  const orders: Order[] = [
    makeOrder({
      id: 'o1',
      orderNumber: 'ORD-GPL-101',
      createdAt: '2026-11-10T09:00:00Z',
      totalAmount: 2500,
      subtotal: 2500,
      items: [
        {
          productId: 'p1',
          sku: 'GPL-CRI-BAT-001',
          name: 'Kashmir Willow Bat',
          brand: 'GoPlay Pro',
          quantity: 1,
          selectedSize: 'SH',
          selectedColor: 'Natural',
          unitPrice: 2500,
          availabilityStatus: 'In Stock',
        },
      ],
    }),
    makeOrder({
      id: 'o2',
      orderNumber: 'ORD-GPL-102',
      createdAt: '2026-11-21T11:00:00Z',
      orderType: 'Pre-order',
      status: 'Supplier Processing',
      paymentMethod: 'Manual Payment Verification',
      paymentStatus: 'Verified',
      shippingAddress: {
        fullName: 'Sylhet Buyer',
        phone: '+8801811223344',
        division: 'Sylhet',
        district: 'Sylhet',
        upazila: 'Sylhet Sadar',
        fullAddress: 'Kumargaon',
      },
      totalAmount: 6000,
      subtotal: 6000,
      items: [
        {
          // Product not in products array -> must fall back to SKU code FTB -> Football
          productId: 'deleted-prod',
          sku: 'GPL-FTB-BOT-009',
          name: 'Pro Match Boots',
          brand: 'Vector',
          quantity: 2,
          selectedSize: '42',
          selectedColor: 'Lime',
          unitPrice: 3000,
          availabilityStatus: 'Pre-order',
        },
      ],
    }),
    makeOrder({
      id: 'o3',
      orderNumber: 'ORD-GPL-103',
      createdAt: '2026-11-21T15:00:00Z',
      totalAmount: 1500,
      subtotal: 1500,
      items: [
        {
          productId: 'p1',
          sku: 'GPL-CRI-BAT-001',
          name: 'Kashmir Willow Bat',
          brand: 'GoPlay Pro',
          quantity: 1,
          selectedSize: 'SH',
          selectedColor: 'Natural',
          unitPrice: 1500,
          availabilityStatus: 'In Stock',
        },
      ],
    }),
    makeOrder({
      id: 'o4',
      orderNumber: 'ORD-GPL-104',
      createdAt: '2026-11-21T18:00:00Z',
      status: 'Cancelled',
      totalAmount: 9000,
      subtotal: 9000,
      items: [
        {
          productId: 'p99',
          sku: 'GPL-BAD-RKT-001',
          name: 'Cancelled Racket',
          brand: 'Yonex',
          quantity: 1,
          selectedSize: '4U',
          selectedColor: 'Black',
          unitPrice: 9000,
          availabilityStatus: 'In Stock',
        },
      ],
    }),
  ];

  const allReport = calculateSalesReport(orders, products, {
    dateRange: 'all',
    orderType: 'all',
    referenceDate: new Date('2026-11-22T00:00:00Z'),
  });

  // 4 total matching, 3 active, 1 cancelled -> 25% cancellation rate
  assert.equal(allReport.totalMatchingOrders, 4);
  assert.equal(allReport.activeOrderCount, 3);
  assert.equal(allReport.cancelledOrRefundedCount, 1);
  assert.equal(allReport.cancellationRatePct, 25);

  // Gross order volume = 2500 + 6000 + 1500 = 10000; AOV = round(10000 / 3) = 3333
  assert.equal(allReport.grossOrderVolume, 10000);
  assert.equal(allReport.earnedRevenue, 4000);
  assert.equal(allReport.heldPreOrderAdvances, 6000);
  assert.equal(allReport.averageOrderValue, 3333);
  assert.equal(allReport.totalUnitsSold, 4);

  // Daily series chronologically sorted: Nov 10 (2500, 1 order), Nov 21 (7500, 2 orders, AOV 3750)
  assert.equal(allReport.dailySeries.length, 2);
  assert.equal(allReport.dailySeries[0].date, '2026-11-10');
  assert.equal(allReport.dailySeries[0].revenue, 2500);
  assert.equal(allReport.dailySeries[1].date, '2026-11-21');
  assert.equal(allReport.dailySeries[1].revenue, 7500);
  assert.equal(allReport.dailySeries[1].orders, 2);
  assert.equal(allReport.dailySeries[1].aov, 3750);

  // Top categories: Football (6000, 60%) > Cricket (4000, 40%)
  assert.equal(allReport.topCategories.length, 2);
  assert.equal(allReport.topCategories[0].categoryLabel, 'Football');
  assert.equal(allReport.topCategories[0].revenue, 6000);
  assert.equal(allReport.topCategories[0].unitsSold, 2);
  assert.equal(allReport.topCategories[0].sharePct, 60);
  assert.equal(allReport.topCategories[1].categoryLabel, 'Cricket');
  assert.equal(allReport.topCategories[1].revenue, 4000);
  assert.equal(allReport.topCategories[1].orderCount, 2);

  // 7-day window ending 2026-11-22 excludes Nov 10 order
  const last7 = calculateSalesReport(orders, products, {
    dateRange: '7d',
    orderType: 'all',
    referenceDate: new Date('2026-11-22T00:00:00Z'),
  });
  assert.equal(last7.activeOrderCount, 2);
  assert.equal(last7.grossOrderVolume, 7500);

  // Order type filter: Ready Stock only
  const readyOnly = calculateSalesReport(orders, products, {
    dateRange: 'all',
    orderType: 'Ready Stock',
    referenceDate: new Date('2026-11-22T00:00:00Z'),
  });
  assert.equal(readyOnly.activeOrderCount, 2);
  assert.equal(readyOnly.grossOrderVolume, 4000);

  // Customer retention & order type breakdown
  // o1 & o3 share +8801711223344 -> 2 unique customers (o1+o3, o2), 1 repeat -> 50%
  assert.equal(allReport.uniqueCustomerCount, 2);
  assert.equal(allReport.repeatCustomerCount, 1);
  assert.equal(allReport.repeatCustomerRatePct, 50);
  assert.equal(allReport.orderTypeBreakdown.length, 2);
  assert.equal(allReport.statusBreakdown.length, 3);

  // Custom date range filter
  const customRange = calculateSalesReport(orders, products, {
    dateRange: 'custom',
    startDate: '2026-11-09',
    endDate: '2026-11-15',
  });
  assert.equal(customRange.activeOrderCount, 1);
  assert.equal(customRange.grossOrderVolume, 2500);
});

test('Discount percentage, complementary products, and cart upsell helpers behave accurately', () => {
  assert.equal(calculateDiscountPct(3650, 3390), 7);
  assert.equal(calculateDiscountPct(1000, 1000), 0);
  assert.equal(calculateDiscountPct(1000, undefined), 0);

  const makeProd = (id: string, cat: Product['category'], price: number, status: Product['availabilityStatus'] = 'In Stock'): Product => ({
    id,
    sku: `GPL-${id}`,
    name: `Item ${id}`,
    nameBn: `Item ${id}`,
    brand: 'GoPlay',
    category: cat,
    categoryLabel: cat,
    model: 'M1',
    description: 'D',
    descriptionBn: 'D',
    specifications: [],
    images: [],
    sizes: ['Standard'],
    colors: ['Black'],
    sellingPrice: price,
    stockQuantity: status === 'In Stock' ? 5 : 0,
    reorderPoint: 2,
    inventoryClass: 'A',
    availabilityStatus: status,
    deliveryEstimate: '2-3 days',
    warrantyInfo: 'None',
    returnEligibility: '7 days',
    countryOfOrigin: 'BD',
    weightDimensions: '0.2 kg',
    updatedAt: '2026-11-20',
  });

  const p1 = makeProd('1', 'cricket', 3000);
  const p2 = makeProd('2', 'cricket', 390);
  const p3 = makeProd('3', 'football', 1200);
  const p4 = makeProd('4', 'running', 2500);
  const p5 = makeProd('5', 'cricket', 500, 'Out of Stock');

  const related = getComplementaryProducts(p1, [p1, p2, p3, p4, p5], 3);
  assert.equal(related.length, 3);
  assert.equal(related[0].id, '2'); // same category prioritized, out-of-stock excluded

  const upsells = getCartUpsellSuggestions(
    [
      {
        productId: '1',
        sku: p1.sku,
        name: p1.name,
        brand: p1.brand,
        image: '',
        unitPrice: 3000,
        quantity: 1,
        selectedSize: 'Standard',
        selectedColor: 'Black',
        availabilityStatus: 'In Stock',
        deliveryEstimate: '2-3 days',
      },
    ],
    [p1, p2, p3, p4, p5],
    2
  );
  assert.deepEqual(upsells.map((u) => u.id), ['2', '3']);
});

test('Sales report period labels, filenames, CSV escaping, and multi-section CSV export', () => {
  assert.equal(formatSalesPeriodLabel({ dateRange: '7d' }), 'Weekly (Last 7 Days)');
  assert.equal(formatSalesPeriodLabel({ dateRange: '30d' }), 'Monthly (Last 30 Days)');
  assert.equal(
    formatSalesPeriodLabel({ dateRange: 'custom', startDate: '2026-11-01', endDate: '2026-11-15' }),
    'Custom (2026-11-01 to 2026-11-15)'
  );
  assert.equal(formatSalesPeriodLabel({ dateRange: 'all' }), 'All Time');

  const ref = new Date('2026-11-24T12:00:00Z');
  assert.equal(
    buildSalesReportFilename('7d', 'csv', undefined, undefined, ref),
    'goplay-sales-report-weekly-7d-2026-11-24.csv'
  );
  assert.equal(
    buildSalesReportFilename('30d', 'csv', undefined, undefined, ref),
    'goplay-sales-report-monthly-30d-2026-11-24.csv'
  );

  // CSV escaping handles commas, quotes, and formula-injection prefixes
  assert.equal(escapeCsvCell('Bat, Pro "Edition"'), '"Bat, Pro ""Edition"""');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell(3780), '3780');

  const report = calculateSalesReport(
    [
      {
        id: 'o1',
        orderNumber: 'ORD-GPL-501',
        shippingAddress: {
          fullName: 'Ariyan, Dhaka',
          phone: '+8801711223344',
          division: 'Dhaka',
          district: 'Dhaka Metro',
          upazila: 'Banani',
          fullAddress: 'Road 11',
        },
        items: [
          {
            productId: 'p1',
            sku: 'GPL-CRI-BAT-001',
            name: 'Kashmir Willow "Pro" Bat',
            brand: 'GoPlay Select',
            quantity: 2,
            selectedSize: 'SH',
            selectedColor: 'Natural',
            unitPrice: 1800,
            availabilityStatus: 'In Stock',
          },
        ],
        orderType: 'Ready Stock',
        subtotal: 3600,
        discountAmount: 0,
        deliveryCharge: 0,
        totalAmount: 3600,
        paymentMethod: 'Cash on Delivery',
        paymentStatus: 'COD Upon Delivery',
        status: 'Delivered',
        estimatedDeliveryPeriod: '2-3 days',
        statusHistory: [],
        createdAt: '2026-11-21T10:00:00Z',
        updatedAt: '2026-11-21T10:00:00Z',
      },
    ],
    []
  );

  const csv = buildSalesReportCsv(report, {
    periodLabel: 'Weekly (Last 7 Days)',
    orderType: 'all',
    generatedAt: '2026-11-24T12:00:00.000Z',
  });

  assert.match(csv, /GoPlay Bangladesh — Sales Performance Report/);
  assert.match(csv, /Reporting Period,Weekly \(Last 7 Days\)/);
  assert.match(csv, /Gross Order Volume \(BDT\),3600/);
  assert.match(csv, /Daily Performance/);
  assert.match(csv, /2026-11-21,1,2,3600,3600,3600/);
  assert.match(csv, /Top-Selling Categories/);
  assert.match(csv, /Cricket,1,2,3600,100/);
  assert.match(csv, /Top-Selling Products/);
  assert.match(csv, /"Kashmir Willow ""Pro"" Bat"/);
  assert.match(csv, /Sales by Bangladesh Division/);
  assert.match(csv, /Order Model Split/);
  assert.match(csv, /Payment Method Split/);
  assert.match(csv, /Fulfillment Status Distribution/);
});

test('ShopPage filter engine handles multi-category, min-max price range, multi-brand, and facet counts', () => {
  const makeProd = (
    id: string,
    category: Product['category'],
    brand: string,
    sellingPrice: number,
    discountPrice?: number
  ): Product => ({
    id,
    sku: `GPL-${id}`,
    name: `Gear ${id}`,
    nameBn: `গিয়ার ${id}`,
    brand,
    category,
    categoryLabel: category,
    model: 'M1',
    description: 'Desc',
    descriptionBn: 'বিবরণ',
    specifications: [],
    images: [],
    sizes: ['Standard'],
    colors: ['Black'],
    sellingPrice,
    discountPrice,
    stockQuantity: 5,
    reorderPoint: 2,
    inventoryClass: 'A',
    availabilityStatus: 'In Stock',
    deliveryEstimate: '2-3 days',
    warrantyInfo: 'None',
    returnEligibility: '7 days',
    countryOfOrigin: 'BD',
    weightDimensions: '0.5 kg',
    updatedAt: '2026-11-20',
  });

  const catalog = [
    makeProd('1', 'cricket', 'GoPlay Select', 3650, 3390),
    makeProd('2', 'cricket', 'Strikeline', 1890),
    makeProd('3', 'football', 'Veloce Pitch', 2150, 1950),
    makeProd('4', 'running', 'GoPlay Select', 950),
  ];

  const bounds = getCatalogPriceBounds(catalog);
  assert.equal(bounds.min, 0);
  assert.equal(bounds.max, 5000);

  const baseFilter = {
    categories: [] as string[],
    brands: [] as string[],
    availability: 'all',
    size: 'all',
    minPrice: 0,
    maxPrice: 5000,
    quickPreset: 'all' as const,
    searchQuery: '',
    sortBy: 'price-asc' as const,
  };

  // Multi-category + price range (effective price uses discountPrice 3390 & 1950)
  const multiCat = filterAndSortShopProducts(catalog, {
    ...baseFilter,
    categories: ['cricket', 'football'],
    minPrice: 1800,
    maxPrice: 2500,
  });
  assert.deepEqual(
    multiCat.map((p) => p.id),
    ['2', '3']
  );

  // Multi-brand filter
  const multiBrand = filterAndSortShopProducts(catalog, {
    ...baseFilter,
    brands: ['GoPlay Select', 'Veloce Pitch'],
  });
  assert.deepEqual(
    multiBrand.map((p) => p.id),
    ['4', '3', '1']
  );

  // Facets show brand counts scoped to selected category & price window
  const facetsAllBrands = computeShopFilterFacets(catalog, {
    ...baseFilter,
    categories: ['cricket'],
  });
  assert.equal(facetsAllBrands.categoryCounts.cricket, 2);
  assert.equal(facetsAllBrands.categoryCounts.football, 1);

  const facets = computeShopFilterFacets(catalog, {
    ...baseFilter,
    categories: ['cricket'],
    brands: ['Strikeline'],
  });
  assert.equal(facets.categoryCounts.cricket, 1);
  assert.equal(facets.categoryCounts.football, undefined);
  assert.equal(facets.brandCounts['GoPlay Select'], 1);
  assert.equal(facets.brandCounts['Strikeline'], 1);
  assert.equal(facets.brandCounts['Veloce Pitch'], undefined);
});

test('Recently viewed helpers deduplicate, cap at 5, resolve products, and safely parse localStorage', () => {
  assert.equal(RECENTLY_VIEWED_LIMIT, 5);

  let history: string[] = [];
  for (const id of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']) {
    history = recordRecentlyViewedProductId(history, id);
  }
  // Most recent first, strictly capped at 5
  assert.deepEqual(history, ['p6', 'p5', 'p4', 'p3', 'p2']);

  // Clicking an existing item promotes it to slot 1 without duplicating
  history = recordRecentlyViewedProductId(history, 'p3');
  assert.deepEqual(history, ['p3', 'p6', 'p5', 'p4', 'p2']);

  // Malformed or dirty localStorage payloads are sanitized cleanly
  assert.deepEqual(parseStoredProductIds('not-json'), []);
  assert.deepEqual(parseStoredProductIds('{"bad":true}'), []);
  assert.deepEqual(
    parseStoredProductIds(JSON.stringify(['p3', 42, 'p3', '  ', 'p1', 'p2', 'p4', 'p5', 'p6'])),
    ['p3', 'p1', 'p2', 'p4', 'p5']
  );

  // Catalog resolution skips missing/stale IDs and preserves clicked order
  const makeStub = (id: string): Product => ({
    id,
    sku: `SKU-${id}`,
    name: `Item ${id}`,
    nameBn: '',
    brand: 'GoPlay',
    category: 'cricket',
    categoryLabel: 'Cricket',
    model: id,
    description: '',
    descriptionBn: '',
    specifications: [],
    images: [''],
    sizes: ['Std'],
    colors: ['Black'],
    sellingPrice: 1000,
    stockQuantity: 5,
    reorderPoint: 2,
    inventoryClass: 'A',
    availabilityStatus: 'In Stock',
    deliveryEstimate: '2-3 days',
    warrantyInfo: 'None',
    returnEligibility: '7 days',
    countryOfOrigin: 'BD',
    weightDimensions: '0.5 kg',
    updatedAt: '2026-11-25',
  });

  const catalog = [makeStub('p1'), makeStub('p2'), makeStub('p3'), makeStub('p5'), makeStub('p6')];
  const resolved = resolveRecentlyViewedProducts(catalog, ['p3', 'missing-id', 'p6', 'p5', 'p2', 'p1']);
  assert.deepEqual(
    resolved.map((p) => p.id),
    ['p3', 'p6', 'p5', 'p2', 'p1']
  );
});

test('Product review helpers validate inputs, aggregate ratings by productId, filter stars, and deduplicate', () => {
  assert.equal(validateReviewInput({ customerName: 'A', rating: 5, comment: 'Great bat!' }).valid, false);
  assert.equal(validateReviewInput({ customerName: 'Tanvir', rating: 6, comment: 'Great bat!' }).valid, false);
  assert.equal(validateReviewInput({ customerName: 'Tanvir', rating: 4, comment: 'Ok' }).valid, false);
  assert.equal(validateReviewInput({ customerName: 'Tanvir', rating: 4, comment: 'Balanced bat weight.' }).valid, true);

  const makeReview = (id: string, productId: string, rating: number, createdAt: string): Review => ({
    id,
    productId,
    productName: `Product ${productId}`,
    customerName: `User ${id}`,
    rating,
    comment: `Review ${id}`,
    verifiedPurchase: false,
    approved: true,
    createdAt,
  });

  const existing: Review[] = [
    makeReview('r1', 'prod-1', 4, '2026-11-20T10:00:00Z'),
    makeReview('r2', 'prod-2', 2, '2026-11-21T10:00:00Z'),
  ];
  const incoming: Review[] = [
    makeReview('r3', 'prod-1', 5, '2026-11-24T12:00:00Z'),
    makeReview('r1', 'prod-1', 4, '2026-11-20T10:00:00Z'), // duplicate id
  ];

  const merged = mergeUniqueReviews(incoming, existing);
  assert.deepEqual(
    merged.map((r) => r.id),
    ['r3', 'r2', 'r1']
  );

  const summary = computeProductReviewSummary(merged, 'prod-1');
  assert.equal(summary.totalCount, 2);
  assert.equal(summary.averageRating, 4.5);
  assert.deepEqual(
    summary.productReviews.map((r) => r.id),
    ['r3', 'r1']
  );
  assert.equal(summary.breakdown.find((b) => b.stars === 5)?.count, 1);
  assert.equal(summary.breakdown.find((b) => b.stars === 5)?.percentage, 50);
  assert.equal(summary.breakdown.find((b) => b.stars === 4)?.count, 1);

  const onlyFiveStars = computeProductReviewSummary(merged, 'prod-1', 5);
  assert.deepEqual(
    onlyFiveStars.filteredReviews.map((r) => r.id),
    ['r3']
  );

  const emptySummary = computeProductReviewSummary(merged, 'prod-99');
  assert.equal(emptySummary.totalCount, 0);
  assert.equal(emptySummary.averageRating, 0);
});

test('buildOrderShippingMilestones maps standard, delivered, pre-order, and halted orders cleanly', () => {
  const baseOrder: Order = {
    id: 'ord-1',
    orderNumber: 'ORD-GPL-1001',
    customerEmail: 'demo@example.com',
    shippingAddress: {
      fullName: 'Test User',
      phone: '+8801711223344',
      email: 'demo@example.com',
      division: 'Sylhet',
      district: 'Sylhet',
      upazila: 'Kumargaon',
      fullAddress: 'Varsity Gate',
    },
    items: [],
    orderType: 'Ready Stock',
    subtotal: 2000,
    discountAmount: 0,
    deliveryCharge: 130,
    totalAmount: 2130,
    paymentMethod: 'Cash on Delivery',
    paymentStatus: 'COD Upon Delivery',
    status: 'Shipped',
    estimatedDeliveryPeriod: '3-5 business days',
    courierName: 'Steadfast',
    trackingNumber: 'SF-123',
    statusHistory: [
      { status: 'Order Received', timestamp: '2026-11-21T09:00:00Z', note: 'Placed' },
      { status: 'Confirmed', timestamp: '2026-11-21T10:00:00Z', note: 'Verified' },
      { status: 'Packed', timestamp: '2026-11-22T11:00:00Z', note: 'Wrapped' },
      { status: 'Shipped', timestamp: '2026-11-22T15:00:00Z', note: 'Handed to courier' },
    ],
    createdAt: '2026-11-21T09:00:00Z',
    updatedAt: '2026-11-22T15:00:00Z',
  };

  const shippedPlan = buildOrderShippingMilestones(baseOrder);
  assert.equal(shippedPlan.isHalted, false);
  assert.equal(shippedPlan.progressPct, 75);
  assert.deepEqual(
    shippedPlan.milestones.map((m) => m.state),
    ['completed', 'completed', 'completed', 'current', 'upcoming']
  );
  assert.equal(shippedPlan.milestones[3].note, 'Handed to courier');

  const deliveredPlan = buildOrderShippingMilestones({
    ...baseOrder,
    status: 'Delivered',
    preOrderStatus: 'In Transit',
  });
  assert.equal(deliveredPlan.progressPct, 100);
  assert.ok(deliveredPlan.milestones.every((m) => m.state === 'completed'));
  assert.equal(deliveredPlan.preOrderMilestones[2].state, 'current');

  const cancelledPlan = buildOrderShippingMilestones({
    ...baseOrder,
    status: 'Cancelled',
    statusHistory: [
      { status: 'Order Received', timestamp: '2026-11-21T09:00:00Z', note: 'Placed' },
      { status: 'Confirmed', timestamp: '2026-11-21T10:00:00Z', note: 'Verified' },
      { status: 'Cancelled', timestamp: '2026-11-21T12:00:00Z', note: 'Customer cancelled' },
    ],
  });
  assert.equal(cancelledPlan.isHalted, true);
  assert.equal(cancelledPlan.haltedNote, 'Customer cancelled');
  assert.deepEqual(
    cancelledPlan.milestones.map((m) => m.state),
    ['completed', 'completed', 'upcoming', 'upcoming', 'upcoming']
  );
});

test('resolveInitialTheme and toggleThemeMode handle stored values and system preference cleanly', () => {
  assert.equal(resolveInitialTheme('dark', false), 'dark');
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme(null, false), 'light');
  assert.equal(resolveInitialTheme('invalid-value', true), 'dark');
  assert.equal(toggleThemeMode('light'), 'dark');
  assert.equal(toggleThemeMode('dark'), 'light');
});

test('filterAndSortShopProducts sorts accurately by price-asc, price-desc, newest (New Arrivals), and featured', () => {
  const makeItem = (
    id: string,
    name: string,
    sellingPrice: number,
    opts: {
      discountPrice?: number;
      isNewArrival?: boolean;
      featured?: boolean;
      isBestSeller?: boolean;
      updatedAt?: string;
    } = {}
  ): Product => ({
    id,
    sku: `GPL-${id}`,
    name,
    nameBn: name,
    brand: 'GoPlay',
    category: 'cricket',
    categoryLabel: 'Cricket',
    model: 'M1',
    description: 'Desc',
    descriptionBn: 'Desc',
    specifications: [],
    images: [],
    sizes: ['Standard'],
    colors: ['Black'],
    sellingPrice,
    discountPrice: opts.discountPrice,
    stockQuantity: 10,
    reorderPoint: 2,
    inventoryClass: 'A',
    availabilityStatus: 'In Stock',
    deliveryEstimate: '2-3 days',
    warrantyInfo: 'Standard',
    returnEligibility: '7 days',
    countryOfOrigin: 'BD',
    weightDimensions: '0.5 kg',
    featured: opts.featured,
    isBestSeller: opts.isBestSeller,
    isNewArrival: opts.isNewArrival,
    updatedAt: opts.updatedAt ?? '2026-11-20T10:00:00Z',
  });

  const sampleCatalog: Product[] = [
    makeItem('a', 'Alpha Bat', 3500, { featured: true, updatedAt: '2026-11-20T10:00:00Z' }),
    makeItem('b', 'Beta Ball', 900, { isNewArrival: true, updatedAt: '2026-11-18T10:00:00Z' }),
    makeItem('c', 'Gamma Shoes', 4200, { discountPrice: 2800, updatedAt: '2026-11-22T10:00:00Z' }),
    makeItem('d', 'Delta Gloves', 1900, { isNewArrival: true, updatedAt: '2026-11-21T10:00:00Z' }),
  ];

  const baseFilter = {
    categories: [] as string[],
    brands: [] as string[],
    availability: 'all',
    size: 'all',
    minPrice: 0,
    maxPrice: 10000,
    quickPreset: 'all' as const,
    searchQuery: '',
  };

  // Price: Low to High uses effective price (discountPrice 2800 for Gamma Shoes)
  assert.deepEqual(
    filterAndSortShopProducts(sampleCatalog, { ...baseFilter, sortBy: 'price-asc' }).map((p) => p.id),
    ['b', 'd', 'c', 'a']
  );

  // Price: High to Low uses effective price
  assert.deepEqual(
    filterAndSortShopProducts(sampleCatalog, { ...baseFilter, sortBy: 'price-desc' }).map((p) => p.id),
    ['a', 'c', 'd', 'b']
  );

  // New Arrivals puts isNewArrival items first (newest updatedAt first), then non-new items by updatedAt desc
  assert.deepEqual(
    filterAndSortShopProducts(sampleCatalog, { ...baseFilter, sortBy: 'newest' }).map((p) => p.id),
    ['d', 'b', 'c', 'a']
  );

  // Featured puts featured/best-seller items first
  assert.deepEqual(
    filterAndSortShopProducts(sampleCatalog, { ...baseFilter, sortBy: 'featured' }).map((p) => p.id),
    ['a', 'b', 'c', 'd']
  );
});

test('extractProductTags and getRecommendedProductsForHistory recommend items by recently viewed categories, tags, and brands', () => {
  const makeProd = (
    id: string,
    name: string,
    category: Product['category'],
    categoryLabel: string,
    brand: string,
    description: string,
    opts: {
      availabilityStatus?: Product['availabilityStatus'];
      featured?: boolean;
      isBestSeller?: boolean;
      isNewArrival?: boolean;
    } = {}
  ): Product => ({
    id,
    sku: `SKU-${id}`,
    name,
    nameBn: name,
    brand,
    category,
    categoryLabel,
    model: 'M1',
    description,
    descriptionBn: description,
    specifications: [],
    images: [],
    sizes: ['Standard'],
    colors: ['Black'],
    sellingPrice: 1500,
    stockQuantity: 8,
    reorderPoint: 2,
    inventoryClass: 'A',
    availabilityStatus: opts.availabilityStatus ?? 'In Stock',
    deliveryEstimate: '2-3 days',
    warrantyInfo: 'Standard',
    returnEligibility: '7 days',
    countryOfOrigin: 'BD',
    weightDimensions: '0.5 kg',
    featured: opts.featured,
    isBestSeller: opts.isBestSeller,
    isNewArrival: opts.isNewArrival,
    updatedAt: '2026-11-20T10:00:00Z',
  });

  const catalog: Product[] = [
    makeProd('cri-bat', 'Kashmir Willow Cricket Bat', 'cricket', 'Cricket', 'GoPlay Select', 'Leather ball cricket bat with cane handle', { featured: true }),
    makeProd('cri-gloves', 'Leather Batting Gloves', 'cricket', 'Cricket', 'Strikeline', 'Supple leather palm batting gloves for cricket'),
    makeProd('cri-ball', 'Club Leather Cricket Ball', 'cricket', 'Cricket', 'Crown Seam', 'Hand stitched 4-piece leather cricket ball'),
    makeProd('cri-oos', 'Out of Stock Bat Cover', 'cricket', 'Cricket', 'GoPlay Select', 'Canvas cricket bat cover', { availabilityStatus: 'Out of Stock' }),
    makeProd('bad-grip', 'Textured Handle Overgrip', 'badminton-tennis', 'Badminton & Tennis', 'CourtCraft', 'Tacky leather-feel handle grip tape', { isNewArrival: true }),
    makeProd('spt-jersey', 'Match Training Jersey', 'sportswear', 'Sportswear', 'GoPlay Select', 'Breathable moisture-wicking training jersey', { isBestSeller: true }),
    makeProd('ftb-ball', 'Match Pro Football', 'football', 'Football', 'Veloce Pitch', 'Thermo-bonded size 5 match football'),
  ];

  const tags = extractProductTags(catalog[0]);
  assert.ok(tags.includes('kashmir'));
  assert.ok(tags.includes('willow'));
  assert.ok(tags.includes('leather'));
  assert.ok(!tags.includes('the'));

  // Empty history falls back to starter picks with isPersonalized: false
  const starter = getRecommendedProductsForHistory(catalog, [], 4);
  assert.equal(starter.isPersonalized, false);
  assert.equal(starter.items.length, 4);
  assert.ok(starter.items.every((entry) => entry.product.availabilityStatus !== 'Out of Stock'));

  // Viewing the cricket bat excludes it and ranks same-category in-stock Cricket items first,
  // while keeping Out of Stock items out of top recommendations and leveraging shared brand/tags
  const rec = getRecommendedProductsForHistory(catalog, [catalog[0]], 4);
  assert.equal(rec.isPersonalized, true);
  assert.equal(rec.primaryCategory, 'cricket');
  assert.equal(rec.items.length, 4);
  assert.ok(!rec.items.some((entry) => entry.product.id === 'cri-bat'));
  assert.deepEqual(rec.items.slice(0, 2).map((e) => e.product.id).sort(), ['cri-ball', 'cri-gloves']);
  // Next items should favor Sportswear (same brand GoPlay Select + related sport) / shared leather/handle tags over Out of Stock
  assert.ok(!rec.items.some((entry) => entry.product.id === 'cri-oos'));
  assert.ok(rec.contextSignals.includes('Cricket'));
});

test('newsletter subscription helpers validate emails, deduplicate subscribers, parse storage, and unsubscribe cleanly', () => {
  assert.equal(isValidNewsletterEmail('athlete@goplay.bd'), true);
  assert.equal(isValidNewsletterEmail('bad-email'), false);
  assert.equal(isValidNewsletterEmail('   '), false);

  const invalid = subscribeNewsletterEmail([], 'not-valid');
  assert.equal(invalid.ok, false);

  const first = subscribeNewsletterEmail([], '  Player1@GoPlay.bd ', '2026-11-25T10:00:00Z');
  assert.equal(first.ok, true);
  if (first.ok) {
    assert.equal(first.alreadySubscribed, false);
    assert.equal(first.subscriber.email, 'player1@goplay.bd');
    assert.equal(first.subscribers.length, 1);

    // Duplicate email (case-insensitive) does not add a second record
    const dup = subscribeNewsletterEmail(first.subscribers, 'PLAYER1@goplay.bd');
    assert.equal(dup.ok, true);
    if (dup.ok) {
      assert.equal(dup.alreadySubscribed, true);
      assert.equal(dup.subscribers.length, 1);
    }

    const second = subscribeNewsletterEmail(first.subscribers, 'coach@goplay.bd', '2026-11-25T10:05:00Z');
    assert.equal(second.ok, true);
    if (second.ok) {
      assert.equal(second.subscribers.length, 2);
      assert.equal(second.subscribers[0].email, 'coach@goplay.bd');

      // Storage roundtrip ignores invalid/duplicate items
      const serialized = JSON.stringify([
        ...second.subscribers,
        { id: 'bad', email: 'invalid-email' },
        { id: 'dup', email: 'COACH@goplay.bd' },
      ]);
      const parsed = parseStoredNewsletterSubscribers(serialized);
      assert.equal(parsed.length, 2);

      // Unsubscribe removes cleanly
      const afterUnsub = unsubscribeNewsletterEmail(parsed, 'Player1@goplay.bd');
      assert.deepEqual(
        afterUnsub.map((s) => s.email),
        ['coach@goplay.bd']
      );
    }
  }

  assert.deepEqual(parseStoredNewsletterSubscribers('corrupted-json'), []);
});

test('validateGiftCardForRedemption and calculateCartTotals apply gift card discounts accurately', () => {
  const activeCard: GiftCard = {
    id: 'gc-1',
    code: 'GIFT500',
    initialBalance: 500,
    remainingBalance: 500,
    active: true,
    description: '৳500 Gift Card',
  };
  const largeCard: GiftCard = {
    id: 'gc-2',
    code: 'GIFT5000',
    initialBalance: 5000,
    remainingBalance: 5000,
    active: true,
    description: '৳5,000 Gift Card',
  };
  const expiredCard: GiftCard = {
    id: 'gc-3',
    code: 'OLD100',
    initialBalance: 500,
    remainingBalance: 500,
    active: true,
    expiresAt: '2025-01-01T00:00:00Z',
    description: 'Expired Card',
  };
  const emptyCard: GiftCard = {
    id: 'gc-4',
    code: 'ZERO',
    initialBalance: 500,
    remainingBalance: 0,
    active: true,
    description: 'Empty Card',
  };

  const refTime = Date.parse('2026-11-26T00:00:00Z');
  assert.equal(validateGiftCardForRedemption(activeCard, refTime).valid, true);
  assert.equal(validateGiftCardForRedemption(expiredCard, refTime).valid, false);
  assert.equal(validateGiftCardForRedemption(emptyCard, refTime).valid, false);
  assert.equal(validateGiftCardForRedemption(null, refTime).valid, false);

  const items: CartItem[] = [
    {
      productId: 'p1',
      sku: 'SKU-1',
      name: 'Match Football',
      brand: 'Veloce Pitch',
      image: '',
      unitPrice: 1950,
      quantity: 1,
      selectedSize: 'Size 5',
      selectedColor: 'White',
      availabilityStatus: 'In Stock',
      deliveryEstimate: '2-3 days',
    },
  ];
  const coupon: Coupon = {
    id: 'c1',
    code: 'GOPLAY100',
    discountType: 'fixed',
    value: 100,
    minOrderAmount: 1500,
    active: true,
    description: '৳100 off',
  };
  const rates = { dhakaMetro: 70, dhakaSuburb: 100, nationwide: 130, freeThreshold: 3500 };

  // Subtotal 1950 - Coupon 100 = 1850 + 70 Dhaka Metro = 1920 pre-gift -> Gift500 reduces total to 1420
  const partial = calculateCartTotals(items, 'Dhaka', 'Dhaka Metro', coupon, rates, activeCard, refTime);
  assert.equal(partial.subtotal, 1950);
  assert.equal(partial.discountAmount, 100);
  assert.equal(partial.deliveryCharge, 70);
  assert.equal(partial.giftCardApplied, true);
  assert.equal(partial.giftCardDiscountAmount, 500);
  assert.equal(partial.giftCardRemainingAfterOrder, 0);
  assert.equal(partial.totalAmount, 1420);

  // Excess gift card balance (5000) covers entire 1920 and preserves 3080 balance
  const excess = calculateCartTotals(items, 'Dhaka', 'Dhaka Metro', coupon, rates, largeCard, refTime);
  assert.equal(excess.giftCardApplied, true);
  assert.equal(excess.giftCardDiscountAmount, 1920);
  assert.equal(excess.totalAmount, 0);
  assert.equal(excess.giftCardRemainingAfterOrder, 3080);

  // Expired or zero-balance card applies zero discount
  const expiredRes = calculateCartTotals(items, 'Dhaka', 'Dhaka Metro', null, rates, expiredCard, refTime);
  assert.equal(expiredRes.giftCardApplied, false);
  assert.equal(expiredRes.giftCardDiscountAmount, 0);
  assert.equal(expiredRes.totalAmount, 2020);
});

test('buildAccountOrderProgress formats 4-stage real-time progress bar (Processing, Shipped, Out for Delivery, Delivered)', () => {
  const baseOrder: Order = {
    id: 'ord-acc-1',
    orderNumber: 'ORD-GPL-2001',
    customerEmail: 'demo@example.com',
    shippingAddress: {
      fullName: 'Test User',
      phone: '+8801711223344',
      email: 'demo@example.com',
      division: 'Sylhet',
      district: 'Sylhet',
      upazila: 'Kumargaon',
      fullAddress: 'Varsity Gate',
    },
    items: [],
    orderType: 'Ready Stock',
    subtotal: 2000,
    discountAmount: 0,
    deliveryCharge: 130,
    totalAmount: 2130,
    paymentMethod: 'Cash on Delivery',
    paymentStatus: 'COD Upon Delivery',
    status: 'Order Received',
    estimatedDeliveryPeriod: '3-5 business days',
    statusHistory: [{ status: 'Order Received', timestamp: '2026-11-21T09:00:00Z', note: 'Placed' }],
    createdAt: '2026-11-21T09:00:00Z',
    updatedAt: '2026-11-21T09:00:00Z',
  };

  const processing = buildAccountOrderProgress(baseOrder);
  assert.deepEqual(
    processing.steps.map((s) => s.label),
    ['Processing', 'Shipped', 'Out for Delivery', 'Delivered']
  );
  assert.equal(processing.progressPct, 25);
  assert.equal(processing.connectorPct, 0);
  assert.equal(processing.currentStageLabel, 'Processing');
  assert.equal(processing.subStatusLabel, 'Order Received');
  assert.equal(processing.isActiveLive, true);
  assert.deepEqual(
    processing.steps.map((s) => s.state),
    ['current', 'upcoming', 'upcoming', 'upcoming']
  );
  assert.equal(processing.courierSummary, undefined);

  const shipped = buildAccountOrderProgress({
    ...baseOrder,
    status: 'Shipped',
    courierName: 'Steadfast',
    trackingNumber: 'SF-123',
    statusHistory: [
      { status: 'Order Received', timestamp: '2026-11-21T09:00:00Z', note: 'Placed' },
      { status: 'Processing', timestamp: '2026-11-22T09:00:00Z', note: 'Packing items' },
      { status: 'Shipped', timestamp: '2026-11-22T15:00:00Z', note: 'Dispatched' },
    ],
  });
  assert.equal(shipped.progressPct, 50);
  assert.equal(shipped.connectorPct, 33);
  assert.equal(shipped.currentStageLabel, 'Shipped');
  assert.equal(shipped.subStatusLabel, undefined);
  assert.equal(shipped.courierSummary, 'Steadfast · SF-123');
  assert.equal(shipped.isActiveLive, true);
  assert.deepEqual(
    shipped.steps.map((s) => s.state),
    ['completed', 'current', 'upcoming', 'upcoming']
  );

  const outForDelivery = buildAccountOrderProgress({
    ...baseOrder,
    status: 'Out for Delivery',
    courierName: 'Steadfast',
    trackingNumber: 'SF-123',
    statusHistory: [
      { status: 'Processing', timestamp: '2026-11-22T09:00:00Z', note: 'Packing' },
      { status: 'Shipped', timestamp: '2026-11-22T15:00:00Z', note: 'Dispatched' },
      { status: 'Out for Delivery', timestamp: '2026-11-23T08:30:00Z', note: 'Rider assigned' },
    ],
  });
  assert.equal(outForDelivery.progressPct, 75);
  assert.equal(outForDelivery.connectorPct, 67);
  assert.equal(outForDelivery.currentStageLabel, 'Out for Delivery');
  assert.equal(outForDelivery.isActiveLive, true);
  assert.deepEqual(
    outForDelivery.steps.map((s) => s.state),
    ['completed', 'completed', 'current', 'upcoming']
  );

  const delivered = buildAccountOrderProgress({
    ...baseOrder,
    status: 'Delivered',
  });
  assert.equal(delivered.progressPct, 100);
  assert.equal(delivered.connectorPct, 100);
  assert.equal(delivered.currentStageLabel, 'Delivered');
  assert.equal(delivered.isActiveLive, false);
  assert.ok(delivered.steps.every((s) => s.state === 'completed'));

  const cancelled = buildAccountOrderProgress({
    ...baseOrder,
    status: 'Cancelled',
    statusHistory: [
      { status: 'Order Received', timestamp: '2026-11-21T09:00:00Z', note: 'Placed' },
      { status: 'Cancelled', timestamp: '2026-11-21T12:00:00Z', note: 'Out of stock' },
    ],
  });
  assert.equal(cancelled.isHalted, true);
  assert.equal(cancelled.isActiveLive, false);
  assert.equal(cancelled.haltedStatus, 'Cancelled');
  assert.equal(cancelled.currentStageLabel, 'Cancelled');
  assert.equal(cancelled.haltedNote, 'Out of stock');
  assert.deepEqual(
    cancelled.steps.map((s) => s.state),
    ['completed', 'upcoming', 'upcoming', 'upcoming']
  );
});

test('calculateCartTotals applies loyalty points without losing free-shipping eligibility and previews points earned', () => {
  const items: CartItem[] = [
    {
      productId: 'p1',
      sku: 'SKU-1',
      name: 'Kashmir Willow Bat',
      brand: 'GoPlay Select',
      image: '',
      unitPrice: 3550,
      quantity: 1,
      selectedSize: 'SH',
      selectedColor: 'Natural',
      availabilityStatus: 'In Stock',
      deliveryEstimate: '2-3 days',
    },
  ];
  const rates = { dhakaMetro: 70, dhakaSuburb: 100, nationwide: 130, freeThreshold: 3500 };

  const withLoyalty = calculateCartTotals(
    items,
    'Sylhet',
    'Sylhet',
    null,
    rates,
    null,
    Date.now(),
    { requestedPoints: 151, availablePoints: 151 }
  );

  assert.equal(withLoyalty.deliveryCharge, 0);
  assert.equal(withLoyalty.loyaltyApplied, true);
  assert.equal(withLoyalty.loyaltyPointsRedeemed, 151);
  assert.equal(withLoyalty.loyaltyDiscountAmount, 151);
  assert.equal(withLoyalty.loyaltyPointsRemainingAfterOrder, 0);
  assert.equal(withLoyalty.totalAmount, 3399);
  // 3550 - 151 = 3399 -> floor(3399 / 25) = 135 pts earned
  assert.equal(withLoyalty.loyaltyPointsToEarn, 135);
});



