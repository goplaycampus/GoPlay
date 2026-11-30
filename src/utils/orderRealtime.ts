import type { Order } from '../types';

export interface OrderStatusChange {
  orderId: string;
  orderNumber: string;
  previousStatus: string;
  nextStatus: string;
  changedAt: string;
}

const TERMINAL_ORDER_STATUSES = new Set<Order['status']>([
  'Delivered',
  'Completed',
  'Cancelled',
  'Refunded',
  'Returned',
]);

export function buildOrderStreamUrl(token: string): string {
  const clean = token.trim();
  if (!clean) return '/api/orders/stream';
  return `/api/orders/stream?token=${encodeURIComponent(clean)}`;
}

export function hasActiveOrdersToTrack(orders: Order[]): boolean {
  return orders.some((order) => !TERMINAL_ORDER_STATUSES.has(order.status));
}

export function mergeSyncedOrders(prevOrders: Order[], incomingOrders: Order[]): Order[] {
  const byId = new Map<string, Order>();
  for (const order of prevOrders) {
    byId.set(order.id, order);
  }
  for (const order of incomingOrders) {
    byId.set(order.id, order);
  }
  // If incomingOrders is an authoritative full snapshot from the user's account, prefer its set while keeping newest-first sort.
  const source = incomingOrders.length > 0 ? incomingOrders : Array.from(byId.values());
  return [...source].sort((a, b) => {
    const tA = Date.parse(a.createdAt || '');
    const tB = Date.parse(b.createdAt || '');
    if (Number.isFinite(tA) && Number.isFinite(tB) && tB !== tA) {
      return tB - tA;
    }
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export function detectOrderStatusChanges(
  prevOrders: Order[],
  nextOrders: Order[],
  nowIso: string = new Date().toISOString()
): Record<string, OrderStatusChange> {
  if (prevOrders.length === 0) return {};

  const prevById = new Map(prevOrders.map((o) => [o.id, o]));
  const changes: Record<string, OrderStatusChange> = {};

  for (const next of nextOrders) {
    const prev = prevById.get(next.id);
    if (!prev) continue;

    const statusChanged = prev.status !== next.status;
    const preOrderChanged = (prev.preOrderStatus ?? '') !== (next.preOrderStatus ?? '');
    const trackingChanged =
      (prev.courierName ?? '') !== (next.courierName ?? '') ||
      (prev.trackingNumber ?? '') !== (next.trackingNumber ?? '');

    if (statusChanged || preOrderChanged || trackingChanged) {
      changes[next.id] = {
        orderId: next.id,
        orderNumber: next.orderNumber,
        previousStatus: prev.status,
        nextStatus: next.status,
        changedAt: next.updatedAt || nowIso,
      };
    }
  }

  return changes;
}
