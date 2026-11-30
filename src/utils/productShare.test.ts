import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductShareUrl,
  buildUrlWithoutSharedProduct,
  extractSharedProductKey,
  findProductByShareKey,
} from './productShare.ts';

test('buildProductShareUrl builds canonical share link with product query parameter', () => {
  const url = buildProductShareUrl('https://goplay.com.bd/?product=old-id#home', { id: 'prod-1' });
  assert.equal(url, 'https://goplay.com.bd/?product=prod-1');

  const withOtherParams = buildProductShareUrl('http://localhost:3000/?lang=bn', { id: 'prod-26' });
  assert.equal(withOtherParams, 'http://localhost:3000/?lang=bn&product=prod-26');
});

test('extractSharedProductKey extracts and trims product query key', () => {
  assert.equal(extractSharedProductKey('?product=prod-4'), 'prod-4');
  assert.equal(extractSharedProductKey('?foo=bar&product=%20GPL-CRI-BAT-001%20'), 'GPL-CRI-BAT-001');
  assert.equal(extractSharedProductKey('?foo=bar'), null);
  assert.equal(extractSharedProductKey(''), null);
});

test('findProductByShareKey matches product by id or case-insensitive SKU', () => {
  const catalog = [
    { id: 'prod-1', sku: 'GPL-CRI-BAT-001' },
    { id: 'prod-26', sku: 'GPL-SPT-BSL-003' },
  ];

  assert.deepEqual(findProductByShareKey(catalog, 'prod-26'), catalog[1]);
  assert.deepEqual(findProductByShareKey(catalog, 'gpl-cri-bat-001'), catalog[0]);
  assert.equal(findProductByShareKey(catalog, 'unknown'), undefined);
  assert.equal(findProductByShareKey(catalog, null), undefined);
});

test('buildUrlWithoutSharedProduct removes product query param while preserving others', () => {
  const cleaned = buildUrlWithoutSharedProduct('http://localhost:3000/?lang=en&product=prod-1');
  assert.equal(cleaned, 'http://localhost:3000/?lang=en');

  const rootClean = buildUrlWithoutSharedProduct('http://localhost:3000/?product=prod-1');
  assert.equal(rootClean, 'http://localhost:3000/');
});
