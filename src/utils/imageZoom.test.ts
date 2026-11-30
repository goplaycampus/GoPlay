import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp,
  computeZoomGeometry,
  DEFAULT_LOUPE_SIZE,
  DEFAULT_ZOOM_LEVEL,
  normalizeZoomLevel,
} from './imageZoom';

test('clamp constrains values within bounds and guards NaN', () => {
  assert.equal(clamp(0.5, 0, 1), 0.5);
  assert.equal(clamp(-10, 0, 100), 0);
  assert.equal(clamp(250, 0, 100), 100);
  assert.equal(clamp(Number.NaN, 10, 20), 10);
});

test('normalizeZoomLevel preserves valid presets and falls back cleanly', () => {
  assert.equal(normalizeZoomLevel(2), 2);
  assert.equal(normalizeZoomLevel(2.5), 2.5);
  assert.equal(normalizeZoomLevel(3), 3);
  assert.equal(normalizeZoomLevel(99), DEFAULT_ZOOM_LEVEL);
});

test('computeZoomGeometry centers loupe and aligns zoomed pixel at pointer center', () => {
  const rect = { left: 100, top: 50, width: 400, height: 300 };
  const geo = computeZoomGeometry(300, 200, rect, 2.5, 160);

  assert.equal(geo.xPct, 50);
  assert.equal(geo.yPct, 50);
  assert.equal(geo.pointerX, 200);
  assert.equal(geo.pointerY, 150);
  assert.equal(geo.loupeLeft, 120);
  assert.equal(geo.loupeTop, 70);
  assert.equal(geo.imgWidth, 1000);
  assert.equal(geo.imgHeight, 750);
  assert.equal(geo.imgLeft, -420);
  assert.equal(geo.imgTop, -295);

  // Pixel at center of loupe (80, 80) maps back to original pointer (200, 150)
  const mappedX = (80 - geo.imgLeft) / 2.5;
  const mappedY = (80 - geo.imgTop) / 2.5;
  assert.equal(mappedX, 200);
  assert.equal(mappedY, 150);
});

test('computeZoomGeometry clamps out-of-bounds pointer coordinates to container edges', () => {
  const rect = { left: 20, top: 40, width: 400, height: 300 };
  const topLeft = computeZoomGeometry(-50, 0, rect, DEFAULT_ZOOM_LEVEL, DEFAULT_LOUPE_SIZE);
  assert.equal(topLeft.xPct, 0);
  assert.equal(topLeft.yPct, 0);
  assert.equal(topLeft.pointerX, 0);
  assert.equal(topLeft.pointerY, 0);

  const bottomRight = computeZoomGeometry(900, 900, rect, DEFAULT_ZOOM_LEVEL, DEFAULT_LOUPE_SIZE);
  assert.equal(bottomRight.xPct, 100);
  assert.equal(bottomRight.yPct, 100);
  assert.equal(bottomRight.pointerX, 400);
  assert.equal(bottomRight.pointerY, 300);
});

test('computeZoomGeometry handles zero-dimension containers gracefully', () => {
  const geo = computeZoomGeometry(10, 10, { left: 0, top: 0, width: 0, height: 0 });
  assert.equal(geo.xPct, 50);
  assert.equal(geo.yPct, 50);
  assert.ok(Number.isFinite(geo.imgLeft));
  assert.ok(Number.isFinite(geo.imgTop));
});
