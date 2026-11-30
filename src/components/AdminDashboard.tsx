import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Box,
  Building2,
  ClipboardList,
  FileText,
  Layers,
  PackageCheck,
  Plus,
  Receipt,
  RefreshCw,
  Settings,
  Shield,
  ShoppingCart,
  Tag,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { SalesReportsTab } from './SalesReportsTab';
import { BLUEPRINT_LAUNCH_BUDGET, CATEGORIES } from '../data/catalog';
import { api } from '../services/api';
import type {
  AuditLog,
  B2BEnquiry,
  ContactMessage,
  Coupon,
  Expense,
  ExpenseCategory,
  InventoryTransaction,
  Order,
  PreOrderWorkflowStatus,
  PriceAlertDispatch,
  PriceAlertSubscription,
  Product,
  ProductRequest,
  ProductRequestStatus,
  Review,
  SportCategorySlug,
  StandardOrderStatus,
  StoreSettings,
  Supplier,
  UserAccount,
} from '../types';
import {
  calculateFinancialSummary,
  calculateGrossMarginPct,
  calculateLandedCost,
  formatBDT,
  type ThemeMode,
} from '../utils/commerce';
import type { AppPage } from './Header';

type AdminTab =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'orders'
  | 'requests'
  | 'b2b'
  | 'suppliers'
  | 'sales-reports'
  | 'expenses'
  | 'coupons'
  | 'customers'
  | 'settings'
  | 'audit';

interface AdminDashboardProps {
  user: UserAccount | null;
  onNavigate: (page: AppPage) => void;
  onCatalogRefresh: () => void;
  theme?: ThemeMode;
}

const ORDER_STATUSES: StandardOrderStatus[] = [
  'Order Received',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Completed',
  'Pre-order Pending',
  'Supplier Processing',
  'Delayed',
  'Cancelled',
  'Refunded',
  'Returned',
];

const PREORDER_STATUSES: PreOrderWorkflowStatus[] = [
  'Awaiting Confirmation',
  'Awaiting Payment',
  'Order Confirmed',
  'Supplier Processing',
  'Sourcing Completed',
  'In Transit',
  'Received',
  'Quality Checked',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Refund Processing',
  'Refunded',
];

const REQUEST_STATUSES: ProductRequestStatus[] = [
  'New Request',
  'Reviewing',
  'Researching Suppliers',
  'Supplier Found',
  'Quotation Prepared',
  'Quotation Sent',
  'Customer Approved',
  'Processing',
  'Completed',
  'Rejected',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Product Purchasing',
  'Packaging',
  'Delivery',
  'Advertising',
  'Website Expenses',
  'Operational Costs',
  'Refunds',
  'Other',
];

export function AdminDashboard({
  user,
  onNavigate,
  onCatalogRefresh,
  theme = 'light',
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [requests, setRequests] = useState<ProductRequest[]>([]);
  const [b2bEnquiries, setB2bEnquiries] = useState<B2BEnquiry[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [inventoryTransactions, setInventoryTransactions] = useState<InventoryTransaction[]>([]);
  const [priceAlertSubscriptions, setPriceAlertSubscriptions] = useState<PriceAlertSubscription[]>([]);
  const [priceAlertDispatches, setPriceAlertDispatches] = useState<PriceAlertDispatch[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [customers, setCustomers] = useState<UserAccount[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);

  // Add Product Form State
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newSku, setNewSku] = useState('GPL-CRI-NEW-001');
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('GoPlay Select');
  const [newCategory, setNewCategory] = useState<SportCategorySlug>('cricket');
  const [newCost, setNewCost] = useState('1200');
  const [newInbound, setNewInbound] = useState('80');
  const [newPrice, setNewPrice] = useState('1750');
  const [newStock, setNewStock] = useState('10');
  const [newStatus, setNewStatus] = useState<'In Stock' | 'Pre-order'>('In Stock');

  // Product Price Editor State
  const [editingPriceProductId, setEditingPriceProductId] = useState<string | null>(null);
  const [editSellingPrice, setEditSellingPrice] = useState('');
  const [editDiscountPrice, setEditDiscountPrice] = useState('');
  const [priceSaving, setPriceSaving] = useState(false);

  // Request Quotation Editor State
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [reqStatus, setReqStatus] = useState<ProductRequestStatus>('Quotation Prepared');
  const [qItemCost, setQItemCost] = useState('0');
  const [qShipping, setQShipping] = useState('0');
  const [qTax, setQTax] = useState('0');
  const [qFee, setQFee] = useState('0');
  const [qValidUntil, setQValidUntil] = useState('2026-12-10');
  const [qEstDelivery, setQEstDelivery] = useState('10–14 business days');
  const [reqAdminNotes, setReqAdminNotes] = useState('');

  // Order Editor State
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [ordStatus, setOrdStatus] = useState<StandardOrderStatus>('Confirmed');
  const [ordPreStatus, setOrdPreStatus] = useState<PreOrderWorkflowStatus>('Order Confirmed');
  const [ordPaymentStatus, setOrdPaymentStatus] = useState<Order['paymentStatus']>('Verified');
  const [ordCourier, setOrdCourier] = useState('');
  const [ordTracking, setOrdTracking] = useState('');
  const [ordInternalNotes, setOrdInternalNotes] = useState('');
  const [ordRefundAmount, setOrdRefundAmount] = useState('0');

  // Expense Form State
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Packaging');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  // Supplier Form State
  const [supName, setSupName] = useState('');
  const [supPerson, setSupPerson] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supLocation, setSupLocation] = useState('');
  const [supAuthScore, setSupAuthScore] = useState(4);
  const [supMarginScore, setSupMarginScore] = useState(4);
  const [supQualityScore, setSupQualityScore] = useState(4);

  // Coupon Form State
  const [cpnCode, setCpnCode] = useState('');
  const [cpnValue, setCpnValue] = useState('150');
  const [cpnMin, setCpnMin] = useState('2000');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.adminOverview();
      setProducts(data.products);
      setOrders(data.orders);
      setRequests(data.requests);
      setB2bEnquiries(data.b2bEnquiries);
      setContactMessages(data.contactMessages ?? []);
      setSuppliers(data.suppliers);
      setExpenses(data.expenses);
      setCoupons(data.coupons);
      setReviews(data.reviews);
      setInventoryTransactions(data.inventoryTransactions);
      setPriceAlertSubscriptions(data.priceAlertSubscriptions ?? []);
      setPriceAlertDispatches(data.priceAlertDispatches ?? []);
      setAuditLogs(data.auditLogs);
      setCustomers(data.customers);
      setSettings(data.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication required.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadOverview();
    } else {
      setLoading(false);
    }
  }, [user, loadOverview]);

  const summary = useMemo(
    () => calculateFinancialSummary(orders, expenses, products),
    [orders, expenses, products]
  );

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <Shield className="w-10 h-10 text-[#111111] dark:text-[#B7F500] mx-auto" />
        <h1 className="font-display text-2xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">
          Administrator Authorization Required
        </h1>
        <p className="text-sm text-[#525252] dark:text-[#A3A3A3]">
          Supplier pricing, purchase costs, customer orders, and financial controls are restricted to verified administrators.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('account')}
          className="px-6 py-3 rounded-md bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-sm font-semibold hover:bg-[#292929] dark:hover:bg-[#A6DE00]"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminCreateProduct({
        sku: newSku,
        name: newName,
        brand: newBrand,
        category: newCategory,
        purchaseCost: Number(newCost),
        inboundCost: Number(newInbound),
        sellingPrice: Number(newPrice),
        stockQuantity: newStatus === 'Pre-order' ? 0 : Number(newStock),
        availabilityStatus: newStatus,
      });
      setShowAddProduct(false);
      setNewName('');
      setStatusBanner(`Created product ${newSku}`);
      await loadOverview();
      onCatalogRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create product');
    }
  };

  const handleQuickStockChange = async (product: Product, delta: number) => {
    setError(null);
    const nextQty = Math.max(0, product.stockQuantity + delta);
    try {
      const res = await api.adminUpdateProduct(product.id, {
        stockQuantity: nextQty,
        availabilityStatus:
          product.availabilityStatus === 'Pre-order'
            ? 'Pre-order'
            : nextQty > 0
            ? 'In Stock'
            : 'Out of Stock',
      });
      const notifySuffix =
        res.automatedNotificationsSent && res.automatedNotificationsSent > 0
          ? ` · Queued ${res.automatedNotificationsSent} restock alert(s)`
          : '';
      setStatusBanner(`Updated stock for ${product.sku} to ${nextQty}${notifySuffix}`);
      await loadOverview();
      onCatalogRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stock');
    }
  };

  const openPriceEditor = (product: Product) => {
    setEditingPriceProductId(product.id);
    setEditSellingPrice(String(product.sellingPrice));
    setEditDiscountPrice(product.discountPrice ? String(product.discountPrice) : '');
    setError(null);
  };

  const handleSaveProductPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPriceProductId) return;
    const targetProduct = products.find((p) => p.id === editingPriceProductId);
    if (!targetProduct) return;

    setPriceSaving(true);
    setError(null);
    try {
      const res = await api.adminUpdateProduct(targetProduct.id, {
        sellingPrice: Number(editSellingPrice),
        discountPrice: editDiscountPrice.trim() ? Number(editDiscountPrice) : null,
      });
      const sentCount = res.priceDropNotificationsSent ?? 0;
      const alertSuffix =
        sentCount > 0 ? ` · Dispatched ${sentCount} price drop email notification(s)` : '';
      setStatusBanner(`Updated pricing for ${targetProduct.sku}${alertSuffix}`);
      setEditingPriceProductId(null);
      await loadOverview();
      onCatalogRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update product pricing');
    } finally {
      setPriceSaving(false);
    }
  };

  const openOrderEditor = (o: Order) => {
    setEditingOrderId(o.id);
    setOrdStatus(o.status);
    setOrdPreStatus(o.preOrderStatus || 'Order Confirmed');
    setOrdPaymentStatus(o.paymentStatus);
    setOrdCourier(o.courierName || '');
    setOrdTracking(o.trackingNumber || '');
    setOrdInternalNotes(o.internalNotes || '');
    setOrdRefundAmount(String(o.refundAmount || 0));
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrderId) return;
    setError(null);
    try {
      await api.adminUpdateOrder(editingOrderId, {
        status: ordStatus,
        preOrderStatus: ordPreStatus,
        paymentStatus: ordPaymentStatus,
        courierName: ordCourier,
        trackingNumber: ordTracking,
        internalNotes: ordInternalNotes,
        refundAmount: Number(ordRefundAmount || 0),
      });
      setEditingOrderId(null);
      setStatusBanner('Order updated and logged to audit trail.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order');
    }
  };

  const openRequestEditor = (r: ProductRequest) => {
    setEditingRequestId(r.id);
    setReqStatus(r.status);
    setQItemCost(String(r.quotation?.itemCost ?? Math.round(r.budgetBdt * 0.78)));
    setQShipping(String(r.quotation?.shippingCost ?? 1200));
    setQTax(String(r.quotation?.taxesAndDuties ?? 800));
    setQFee(String(r.quotation?.serviceFee ?? 750));
    setQValidUntil(r.quotation?.validUntil || '2026-12-10');
    setQEstDelivery(r.quotation?.estimatedDelivery || '10–14 business days');
    setReqAdminNotes(r.internalAdminNotes || '');
  };

  const handleSaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRequestId) return;
    setError(null);
    const itemCost = Number(qItemCost || 0);
    const shippingCost = Number(qShipping || 0);
    const taxesAndDuties = Number(qTax || 0);
    const serviceFee = Number(qFee || 0);
    try {
      await api.adminUpdateRequest(editingRequestId, {
        status: reqStatus,
        internalAdminNotes: reqAdminNotes,
        quotation: {
          itemCost,
          shippingCost,
          taxesAndDuties,
          serviceFee,
          totalQuotedPrice: itemCost + shippingCost + taxesAndDuties + serviceFee,
          validUntil: qValidUntil,
          estimatedDelivery: qEstDelivery,
        },
      });
      setEditingRequestId(null);
      setStatusBanner('Product request & quotation updated.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update product request');
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.adminCreateExpense({
        category: expCategory,
        description: expDesc,
        amount: Number(expAmount),
      });
      setExpDesc('');
      setExpAmount('');
      setStatusBanner('Expense logged.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record expense');
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.adminCreateSupplier({
        name: supName,
        contactPerson: supPerson,
        phone: supPhone,
        location: supLocation,
        scorecard: {
          authenticityDocs: supAuthScore,
          priceMargin: supMarginScore,
          productQuality: supQualityScore,
          availabilityConsistency: 4,
          deliveryReliability: 4,
          returnWarranty: 4,
        },
      });
      setSupName('');
      setSupPerson('');
      setSupPhone('');
      setSupLocation('');
      setStatusBanner('Supplier added with weighted scorecard.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add supplier');
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.adminCreateCoupon({
        code: cpnCode,
        discountType: 'fixed',
        value: Number(cpnValue),
        minOrderAmount: Number(cpnMin),
        description: `৳${cpnValue} off orders ৳${cpnMin}+`,
      });
      setCpnCode('');
      setStatusBanner('Coupon created.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create coupon');
    }
  };

  const handleUpdateContactStatus = async (id: string, status: ContactMessage['status']) => {
    setError(null);
    try {
      const res = await api.adminUpdateContactMessage(id, status);
      setContactMessages((prev) => prev.map((m) => (m.id === id ? res.message : m)));
      setStatusBanner(`Marked support ticket ${res.message.ticketNumber} as ${status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update support message');
    }
  };

  const sidebarItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview & KPIs', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'sales-reports', label: 'Sales Reports', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'products', label: 'Products', icon: <Box className="w-4 h-4" /> },
    { id: 'inventory', label: 'Inventory & Logs', icon: <Layers className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders & Pre-orders', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'requests', label: 'Product Requests', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'b2b', label: 'B2B Enquiries', icon: <Building2 className="w-4 h-4" /> },
    { id: 'suppliers', label: 'Suppliers & Scores', icon: <Truck className="w-4 h-4" /> },
    { id: 'expenses', label: 'Expenses & Budget', icon: <Receipt className="w-4 h-4" /> },
    { id: 'coupons', label: 'Coupons', icon: <Tag className="w-4 h-4" /> },
    {
      id: 'customers',
      label:
        contactMessages.filter((m) => m.status === 'New').length > 0
          ? `Customers & Support (${contactMessages.filter((m) => m.status === 'New').length} new)`
          : 'Customers & Reviews',
      icon: <Users className="w-4 h-4" />,
    },
    { id: 'settings', label: 'Store Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'audit', label: 'Audit Logs', icon: <Activity className="w-4 h-4" /> },
  ];

  const previewLanded = calculateLandedCost(Number(newCost || 0), Number(newInbound || 0));
  const previewMargin = calculateGrossMarginPct(Number(newPrice || 0), previewLanded);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 print:p-0 print:max-w-none">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E5E5E5] dark:border-[#2A2A2A] print:hidden">
        <div>
          <p className="text-xs font-semibold text-[#525252] dark:text-[#A3A3A3]">
            GoPlay Operations · Business Control Centre
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111111] dark:text-[#F5F5F5]">
            Admin Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#222222]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Data</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="px-4 py-2 rounded-md bg-[#111111] dark:bg-[#242424] dark:border dark:border-[#3A3A3A] text-white dark:text-[#F5F5F5] text-xs font-semibold hover:bg-[#292929] dark:hover:bg-[#2F2F2F]"
          >
            View Storefront
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="mt-4 p-3 rounded-md bg-[#F0FDF4] dark:bg-[#12261A] border border-[#BBF7D0] dark:border-[#22543D] text-xs font-semibold text-[#166534] dark:text-[#86EFAC] flex justify-between print:hidden">
          <span>{statusBanner}</span>
          <button type="button" onClick={() => setStatusBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 p-3 rounded-md bg-[#FEF2F2] dark:bg-[#2A1515] border border-[#FECACA] dark:border-[#7F1D1D] text-xs text-[#991B1B] dark:text-[#FCA5A5] print:hidden">
          {error}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start print:mt-0 print:block">
        {/* Sidebar */}
        <aside className="lg:col-span-3 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-2 bg-[#FAFAFA] dark:bg-[#151515] space-y-1 print:hidden">
          {sidebarItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-semibold text-left transition-colors ${
                activeTab === item.id
                  ? 'bg-[#111111] dark:bg-[#242424] text-white dark:border dark:border-[#B7F500]/60'
                  : 'text-[#292929] dark:text-[#D4D4D4] hover:bg-[#E5E5E5] dark:hover:bg-[#242424]'
              }`}
            >
              <span className={activeTab === item.id ? 'text-[#B7F500]' : 'text-[#525252] dark:text-[#A3A3A3]'}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </aside>

        {/* Main Viewport */}
        <div className="lg:col-span-9 space-y-6 print:w-full">
          {loading ? (
            <div className="p-12 border border-[#E5E5E5] dark:border-[#2A2A2A] bg-white dark:bg-[#151515] rounded-lg text-center text-sm text-[#525252] dark:text-[#A3A3A3]">
              Loading live stored records...
            </div>
          ) : (
            <>
              {/* OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="p-4 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">Total Orders</p>
                      <p className="font-mono-num text-2xl font-bold text-[#111111] dark:text-[#F5F5F5] mt-1">
                        {summary.totalOrders}
                      </p>
                      <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3] mt-1">
                        {summary.pendingOrders} pending · {summary.completedOrders} completed
                      </p>
                    </div>
                    <div className="p-4 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">Earned Revenue</p>
                      <p className="font-mono-num text-2xl font-bold text-[#111111] dark:text-[#F5F5F5] mt-1">
                        {formatBDT(summary.earnedRevenue)}
                      </p>
                      <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3] mt-1">
                        Pre-order held: {formatBDT(summary.heldPreOrderAdvances)}
                      </p>
                    </div>
                    <div className="p-4 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">Inventory Cost Value</p>
                      <p className="font-mono-num text-2xl font-bold text-[#111111] dark:text-[#F5F5F5] mt-1">
                        {formatBDT(summary.inventoryCostValue)}
                      </p>
                      <p className="text-[11px] text-[#92400E] dark:text-[#FCD34D] mt-1">
                        {summary.lowStockCount} low-stock SKU(s)
                      </p>
                    </div>
                    <div className="p-4 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">Active Requests / Pre-orders</p>
                      <p className="font-mono-num text-2xl font-bold text-[#111111] dark:text-[#F5F5F5] mt-1">
                        {requests.length} / {summary.pendingPreOrdersCount}
                      </p>
                      <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3] mt-1">
                        Cancelled: {summary.cancelledOrders} · Refunds: {formatBDT(summary.refundsRecorded)}
                      </p>
                    </div>
                  </div>

                  <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
                        Recent Stored Orders
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('sales-reports')}
                        className="text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:underline decoration-[#B7F500] decoration-2 underline-offset-4"
                      >
                        View Full Sales Reports →
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="border-b border-[#E5E5E5] dark:border-[#2A2A2A] text-[#525252] dark:text-[#A3A3A3]">
                          <tr>
                            <th className="py-2 pr-3">Order ID</th>
                            <th className="py-2 pr-3">Customer</th>
                            <th className="py-2 pr-3">Type</th>
                            <th className="py-2 pr-3">Status</th>
                            <th className="py-2 text-right">Total (BDT)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F4F4F4] dark:divide-[#242424] text-[#292929] dark:text-[#D4D4D4]">
                          {orders.slice(0, 6).map((o) => (
                            <tr key={o.id}>
                              <td className="py-2.5 pr-3 font-mono-num font-bold text-[#111111] dark:text-[#F5F5F5]">{o.orderNumber}</td>
                              <td className="py-2.5 pr-3">{o.shippingAddress.fullName}</td>
                              <td className="py-2.5 pr-3">{o.orderType}</td>
                              <td className="py-2.5 pr-3">{o.status}</td>
                              <td className="py-2.5 text-right font-mono-num font-semibold text-[#111111] dark:text-[#F5F5F5]">
                                {formatBDT(o.totalAmount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* PRODUCTS */}
              {activeTab === 'products' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
                      Product Catalogue ({products.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowAddProduct((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#B7F500] text-[#111111] text-xs font-bold hover:bg-[#A6DE00]"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Product</span>
                    </button>
                  </div>

                  {showAddProduct && (
                    <form
                      onSubmit={handleCreateProduct}
                      className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-[#FAFAFA] dark:bg-[#1A1A1A] space-y-4"
                    >
                      <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                        New Product + Landed Cost Calculator
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          required
                          value={newSku}
                          onChange={(e) => setNewSku(e.target.value)}
                          placeholder="SKU (GPL-CAT-XXX)"
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs font-mono-num"
                        />
                        <input
                          required
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="Product Name"
                          className="sm:col-span-2 border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs"
                        />
                        <input
                          value={newBrand}
                          onChange={(e) => setNewBrand(e.target.value)}
                          placeholder="Brand"
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs"
                        />
                        <select
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value as SportCategorySlug)}
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c.slug} value={c.slug}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={newStatus}
                          onChange={(e) => setNewStatus(e.target.value as 'In Stock' | 'Pre-order')}
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs"
                        >
                          <option value="In Stock">In Stock</option>
                          <option value="Pre-order">Pre-order</option>
                        </select>
                        <input
                          type="number"
                          value={newCost}
                          onChange={(e) => setNewCost(e.target.value)}
                          placeholder="Purchase Cost (BDT)"
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs font-mono-num"
                        />
                        <input
                          type="number"
                          value={newInbound}
                          onChange={(e) => setNewInbound(e.target.value)}
                          placeholder="Inbound/Pkg Cost"
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs font-mono-num"
                        />
                        <input
                          type="number"
                          value={newPrice}
                          onChange={(e) => setNewPrice(e.target.value)}
                          placeholder="Selling Price (BDT)"
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs font-mono-num"
                        />
                        <input
                          type="number"
                          value={newStock}
                          onChange={(e) => setNewStock(e.target.value)}
                          placeholder="Stock Qty"
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs font-mono-num"
                        />
                        <div className="sm:col-span-2 flex items-center text-xs text-[#292929] dark:text-[#D4D4D4] font-mono-num">
                          Landed Cost: {formatBDT(previewLanded)} · Gross Margin: {previewMargin}%
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-xs font-semibold"
                      >
                        Save Product
                      </button>
                    </form>
                  )}

                  {editingPriceProductId && (() => {
                    const targetProduct = products.find((p) => p.id === editingPriceProductId);
                    if (!targetProduct) return null;
                    return (
                      <form
                        onSubmit={handleSaveProductPrice}
                        data-testid="admin-price-editor"
                        className="border border-[#111111] dark:border-[#B7F500]/60 rounded-lg p-5 bg-[#FAFAFA] dark:bg-[#1A1A1A] space-y-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                            Update Pricing — {targetProduct.name} ({targetProduct.sku})
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditingPriceProductId(null)}
                            className="text-xs font-semibold text-[#525252] dark:text-[#A3A3A3] hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block space-y-1 text-xs">
                            <span className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
                              Regular Selling Price (BDT ৳)
                            </span>
                            <input
                              type="number"
                              required
                              min={1}
                              value={editSellingPrice}
                              onChange={(e) => setEditSellingPrice(e.target.value)}
                              data-testid="admin-edit-selling-price"
                              className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs font-mono-num"
                            />
                          </label>
                          <label className="block space-y-1 text-xs">
                            <span className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
                              Promo / Discount Price (BDT ৳, optional)
                            </span>
                            <input
                              type="number"
                              min={1}
                              value={editDiscountPrice}
                              onChange={(e) => setEditDiscountPrice(e.target.value)}
                              placeholder="Leave blank for no promo price"
                              data-testid="admin-edit-discount-price"
                              className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs font-mono-num"
                            />
                          </label>
                        </div>
                        <button
                          type="submit"
                          disabled={priceSaving}
                          data-testid="admin-save-price-btn"
                          className="px-4 py-2 rounded bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] text-xs font-semibold disabled:opacity-60"
                        >
                          {priceSaving ? 'Saving...' : 'Save Pricing'}
                        </button>
                      </form>
                    );
                  })()}

                  <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515] overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#FAFAFA] dark:bg-[#1C1C1C] border-b border-[#E5E5E5] dark:border-[#2A2A2A] text-[#525252] dark:text-[#A3A3A3]">
                        <tr>
                          <th className="p-3">SKU</th>
                          <th className="p-3">Product</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Cost</th>
                          <th className="p-3 text-right">Price</th>
                          <th className="p-3 text-right">Stock</th>
                          <th className="p-3 text-right">Adjust</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4F4F4] dark:divide-[#242424] text-[#292929] dark:text-[#D4D4D4]">
                        {products.map((p) => (
                          <tr key={p.id}>
                            <td className="p-3 font-mono-num whitespace-nowrap">{p.sku}</td>
                            <td className="p-3 font-medium text-[#111111] dark:text-[#F5F5F5]">{p.name}</td>
                            <td className="p-3 whitespace-nowrap">{p.availabilityStatus}</td>
                            <td className="p-3 text-right font-mono-num">
                              {formatBDT(p.purchaseCost ?? 0)}
                            </td>
                            <td className="p-3 text-right font-mono-num font-semibold text-[#111111] dark:text-[#F5F5F5]">
                              {formatBDT(p.discountPrice ?? p.sellingPrice)}
                            </td>
                            <td className="p-3 text-right font-mono-num">{p.stockQuantity}</td>
                            <td className="p-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openPriceEditor(p)}
                                data-testid={`admin-price-btn-${p.id}`}
                                className="px-2 py-0.5 border border-[#D4D4D4] dark:border-[#3A3A3A] rounded mr-1.5 hover:bg-[#F4F4F4] dark:hover:bg-[#242424]"
                              >
                                Price
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickStockChange(p, -1)}
                                className="px-2 py-0.5 border border-[#D4D4D4] dark:border-[#3A3A3A] rounded mr-1 hover:bg-[#F4F4F4] dark:hover:bg-[#242424]"
                              >
                                −
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickStockChange(p, 1)}
                                className="px-2 py-0.5 border border-[#D4D4D4] dark:border-[#3A3A3A] rounded hover:bg-[#F4F4F4] dark:hover:bg-[#242424]"
                              >
                                +
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div
                    data-testid="admin-price-alerts-section"
                    className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                        Price Drop Watchers ({priceAlertSubscriptions.filter((s) => s.status === 'waiting').length} active) · Email Dispatches ({priceAlertDispatches.length})
                      </h3>
                    </div>
                    {priceAlertSubscriptions.length === 0 && priceAlertDispatches.length === 0 ? (
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                        Customer price alerts and automated price-drop email notifications will appear here.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                        <div className="space-y-2">
                          <p className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
                            Active &amp; Triggered Watchers ({priceAlertSubscriptions.length})
                          </p>
                          <div className="divide-y divide-[#F4F4F4] dark:divide-[#242424] border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-md">
                            {priceAlertSubscriptions.slice(0, 12).map((sub) => (
                              <div key={sub.id} className="p-2.5 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">
                                    {sub.sku} · {sub.email}
                                  </p>
                                  <p className="font-mono-num text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                                    Target ≤ {formatBDT(sub.targetPrice)} (from {formatBDT(sub.priceAtSubscription)})
                                  </p>
                                </div>
                                <span
                                  className={`font-semibold whitespace-nowrap ${
                                    sub.status === 'notified'
                                      ? 'text-[#166534] dark:text-[#4ADE80]'
                                      : 'text-[#525252] dark:text-[#A3A3A3]'
                                  }`}
                                >
                                  {sub.status === 'notified' ? 'Notified' : 'Waiting'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <p className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
                            Dispatched Price Drop Emails ({priceAlertDispatches.length})
                          </p>
                          {priceAlertDispatches.length === 0 ? (
                            <p className="text-[#525252] dark:text-[#A3A3A3]">
                              No price drop emails sent yet. Drop a watched product price below a subscriber&apos;s threshold to trigger an automated email.
                            </p>
                          ) : (
                            <div className="divide-y divide-[#F4F4F4] dark:divide-[#242424] border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-md">
                              {priceAlertDispatches.slice(0, 12).map((dsp) => (
                                <div key={dsp.id} className="p-2.5 space-y-1">
                                  <p className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
                                    To: {dsp.recipientEmail} · {dsp.sku}
                                  </p>
                                  <p className="text-[#292929] dark:text-[#D4D4D4]">{dsp.subject}</p>
                                  <p className="text-[11px] text-[#525252] dark:text-[#A3A3A3]">
                                    {dsp.message}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* INVENTORY TRANSACTIONS */}
              {activeTab === 'inventory' && (
                <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-4">
                  <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5] flex items-center gap-2">
                    <PackageCheck className="w-5 h-5" /> Inventory Movement Ledger ({inventoryTransactions.length})
                  </h2>
                  {inventoryTransactions.length === 0 ? (
                    <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                      Stock movements from orders and admin stock adjustments will appear here automatically.
                    </p>
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-[#E5E5E5] dark:border-[#2A2A2A] text-[#525252] dark:text-[#A3A3A3]">
                        <tr>
                          <th className="py-2">SKU</th>
                          <th className="py-2">Type</th>
                          <th className="py-2 text-right">Change</th>
                          <th className="py-2 text-right">Resulting Stock</th>
                          <th className="py-2">Reference</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F4F4F4] dark:divide-[#242424] text-[#292929] dark:text-[#D4D4D4]">
                        {inventoryTransactions.map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-2 font-mono-num">{tx.sku}</td>
                            <td className="py-2">{tx.type}</td>
                            <td className="py-2 text-right font-mono-num">
                              {tx.quantityChange > 0 ? `+${tx.quantityChange}` : tx.quantityChange}
                            </td>
                            <td className="py-2 text-right font-mono-num">{tx.resultingStock}</td>
                            <td className="py-2">{tx.reference}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* ORDERS & PRE-ORDERS */}
              {activeTab === 'orders' && (
                <div className="space-y-5">
                  <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
                    Orders &amp; Pre-Orders ({orders.length})
                  </h2>

                  {editingOrderId && (
                    <form
                      onSubmit={handleSaveOrder}
                      className="border border-[#111111] dark:border-[#B7F500]/60 rounded-lg p-5 bg-[#FAFAFA] dark:bg-[#1A1A1A] space-y-4"
                    >
                      <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                        Manage Order Fulfillment, Courier &amp; Refunds
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Order Status</label>
                          <select
                            value={ordStatus}
                            onChange={(e) => setOrdStatus(e.target.value as StandardOrderStatus)}
                            className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-2 text-xs"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Pre-order Status</label>
                          <select
                            value={ordPreStatus}
                            onChange={(e) => setOrdPreStatus(e.target.value as PreOrderWorkflowStatus)}
                            className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-2 text-xs"
                          >
                            {PREORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Payment Status</label>
                          <select
                            value={ordPaymentStatus}
                            onChange={(e) =>
                              setOrdPaymentStatus(e.target.value as Order['paymentStatus'])
                            }
                            className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-2 text-xs"
                          >
                            <option value="COD Upon Delivery">COD Upon Delivery</option>
                            <option value="Pending Verification">Pending Verification</option>
                            <option value="Verified">Verified</option>
                            <option value="Refund Pending">Refund Pending</option>
                            <option value="Refunded">Refunded</option>
                          </select>
                        </div>
                        <input
                          value={ordCourier}
                          onChange={(e) => setOrdCourier(e.target.value)}
                          placeholder="Courier Name (e.g. Steadfast / Pathao)"
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs"
                        />
                        <input
                          value={ordTracking}
                          onChange={(e) => setOrdTracking(e.target.value)}
                          placeholder="Courier Tracking Number"
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs font-mono-num"
                        />
                        <input
                          type="number"
                          value={ordRefundAmount}
                          onChange={(e) => setOrdRefundAmount(e.target.value)}
                          placeholder="Refund Amount (BDT)"
                          className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs font-mono-num"
                        />
                        <input
                          value={ordInternalNotes}
                          onChange={(e) => setOrdInternalNotes(e.target.value)}
                          placeholder="Internal admin notes (hidden from customer)"
                          className="sm:col-span-3 border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="px-4 py-2 rounded bg-[#B7F500] text-[#111111] text-xs font-bold hover:bg-[#A6DE00]"
                        >
                          Save Order Update
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingOrderId(null)}
                          className="px-4 py-2 rounded border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#242424]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515] divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A]">
                    {orders.map((o) => (
                      <div key={o.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                        <div className="space-y-1">
                          <p className="font-mono-num font-bold text-sm text-[#111111] dark:text-[#F5F5F5]">
                            {o.orderNumber} · {o.orderType}
                          </p>
                          <p className="text-[#292929] dark:text-[#D4D4D4]">
                            {o.shippingAddress.fullName} ({o.shippingAddress.phone}) · {o.shippingAddress.district}
                          </p>
                          <p className="text-[#525252] dark:text-[#A3A3A3]">
                            Status: <strong className="text-[#111111] dark:text-[#F5F5F5]">{o.status}</strong> · Payment: {o.paymentMethod} ({o.paymentStatus})
                          </p>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-mono-num text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">{formatBDT(o.totalAmount)}</span>
                          <button
                            type="button"
                            onClick={() => openOrderEditor(o)}
                            className="px-3 py-1.5 rounded bg-[#111111] dark:bg-[#242424] dark:border dark:border-[#3A3A3A] text-white dark:text-[#F5F5F5] font-semibold hover:bg-[#292929] dark:hover:bg-[#2F2F2F]"
                          >
                            Manage
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PRODUCT REQUESTS */}
              {activeTab === 'requests' && (
                <div className="space-y-5">
                  <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
                    Special Product Sourcing Requests ({requests.length})
                  </h2>

                  {editingRequestId && (
                    <form
                      onSubmit={handleSaveRequest}
                      className="border border-[#111111] dark:border-[#B7F500]/60 rounded-lg p-5 bg-[#FAFAFA] dark:bg-[#1A1A1A] space-y-4"
                    >
                      <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                        Update Sourcing Status &amp; Prepare Itemized BDT Quotation
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Request Status</label>
                          <select
                            value={reqStatus}
                            onChange={(e) => setReqStatus(e.target.value as ProductRequestStatus)}
                            className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-2 text-xs"
                          >
                            {REQUEST_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Item Cost (BDT)</label>
                          <input
                            type="number"
                            value={qItemCost}
                            onChange={(e) => setQItemCost(e.target.value)}
                            className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-2 text-xs font-mono-num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Shipping (BDT)</label>
                          <input
                            type="number"
                            value={qShipping}
                            onChange={(e) => setQShipping(e.target.value)}
                            className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-2 text-xs font-mono-num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Taxes &amp; Duties (BDT)</label>
                          <input
                            type="number"
                            value={qTax}
                            onChange={(e) => setQTax(e.target.value)}
                            className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-2 text-xs font-mono-num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Service Fee (BDT)</label>
                          <input
                            type="number"
                            value={qFee}
                            onChange={(e) => setQFee(e.target.value)}
                            className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-2 text-xs font-mono-num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Quotation Valid Until</label>
                          <input
                            type="date"
                            value={qValidUntil}
                            onChange={(e) => setQValidUntil(e.target.value)}
                            className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-2 text-xs"
                          />
                        </div>
                        <input
                          value={qEstDelivery}
                          onChange={(e) => setQEstDelivery(e.target.value)}
                          placeholder="Estimated Delivery Period"
                          className="sm:col-span-3 border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs"
                        />
                        <textarea
                          rows={2}
                          value={reqAdminNotes}
                          onChange={(e) => setReqAdminNotes(e.target.value)}
                          placeholder="Internal admin supplier notes (never visible to customers)"
                          className="sm:col-span-3 border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 text-xs"
                        />
                      </div>
                      <p className="text-xs font-mono-num font-bold text-[#111111] dark:text-[#F5F5F5]">
                        Total Quoted Price:{' '}
                        {formatBDT(
                          Number(qItemCost || 0) +
                            Number(qShipping || 0) +
                            Number(qTax || 0) +
                            Number(qFee || 0)
                        )}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          className="px-4 py-2 rounded bg-[#B7F500] text-[#111111] text-xs font-bold hover:bg-[#A6DE00]"
                        >
                          Save Request &amp; Quote
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingRequestId(null)}
                          className="px-4 py-2 rounded border border-[#D4D4D4] dark:border-[#3A3A3A] text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#242424]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515] divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A]">
                    {requests.map((r) => (
                      <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                        <div className="space-y-1">
                          <p className="font-mono-num font-bold text-sm text-[#111111] dark:text-[#F5F5F5]">
                            {r.requestNumber} · {r.productName}
                          </p>
                          <p className="text-[#292929] dark:text-[#D4D4D4]">
                            Customer: {r.customerName} ({r.phone}) · Budget: {formatBDT(r.budgetBdt)}
                          </p>
                          <p className="text-[#525252] dark:text-[#A3A3A3]">
                            Status: <strong className="text-[#111111] dark:text-[#F5F5F5]">{r.status}</strong>
                            {r.quotation ? ` · Quoted ${formatBDT(r.quotation.totalQuotedPrice)}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openRequestEditor(r)}
                          className="px-3 py-1.5 rounded bg-[#111111] dark:bg-[#242424] dark:border dark:border-[#3A3A3A] text-white dark:text-[#F5F5F5] font-semibold hover:bg-[#292929] dark:hover:bg-[#2F2F2F]"
                        >
                          Review &amp; Quote
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* B2B ENQUIRIES */}
              {activeTab === 'b2b' && (
                <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-4">
                  <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
                    B2B &amp; Institutional Enquiries ({b2bEnquiries.length})
                  </h2>
                  {b2bEnquiries.length === 0 ? (
                    <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                      No institutional enquiries submitted yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A]">
                      {b2bEnquiries.map((b) => (
                        <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
                          <div>
                            <p className="font-bold text-sm text-[#111111] dark:text-[#F5F5F5]">
                              {b.enquiryNumber} · {b.organizationName} ({b.organizationType})
                            </p>
                            <p className="text-[#525252] dark:text-[#A3A3A3]">
                              {b.contactPerson} ({b.phone}) · Qty: {b.estimatedQuantity} · {b.requiredProducts}
                            </p>
                          </div>
                          <select
                            aria-label={`Status for ${b.enquiryNumber}`}
                            value={b.status}
                            onChange={async (e) => {
                              await api.adminUpdateB2B(b.id, {
                                status: e.target.value as B2BEnquiry['status'],
                              });
                              loadOverview();
                            }}
                            className="border border-[#D4D4D4] dark:border-[#3A3A3A] rounded px-2.5 py-1.5 bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5]"
                          >
                            <option value="New">New</option>
                            <option value="Reviewing">Reviewing</option>
                            <option value="Quotation Sent">Quotation Sent</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="Closed">Closed</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SUPPLIERS */}
              {activeTab === 'suppliers' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleAddSupplier}
                    className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-[#FAFAFA] dark:bg-[#1A1A1A] space-y-3"
                  >
                    <h2 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
                      Add Verified Supplier &amp; Scorecard (Blueprint §6.3)
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs text-[#292929] dark:text-[#D4D4D4]">
                      <input
                        required
                        value={supName}
                        onChange={(e) => setSupName(e.target.value)}
                        placeholder="Supplier Business Name"
                        className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2"
                      />
                      <input
                        required
                        value={supPerson}
                        onChange={(e) => setSupPerson(e.target.value)}
                        placeholder="Contact Person"
                        className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2"
                      />
                      <input
                        value={supPhone}
                        onChange={(e) => setSupPhone(e.target.value)}
                        placeholder="Phone"
                        className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2"
                      />
                      <input
                        value={supLocation}
                        onChange={(e) => setSupLocation(e.target.value)}
                        placeholder="Location"
                        className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2"
                      />
                      <label className="flex items-center gap-2">
                        <span>Authenticity (1-5):</span>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={supAuthScore}
                          onChange={(e) => setSupAuthScore(Number(e.target.value))}
                          className="w-14 border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2 py-1"
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        <span>Margin (1-5):</span>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={supMarginScore}
                          onChange={(e) => setSupMarginScore(Number(e.target.value))}
                          className="w-14 border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2 py-1"
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        <span>Quality (1-5):</span>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={supQualityScore}
                          onChange={(e) => setSupQualityScore(Number(e.target.value))}
                          className="w-14 border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2 py-1"
                        />
                      </label>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] font-semibold"
                      >
                        Add Supplier
                      </button>
                    </div>
                  </form>

                  <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515] divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A]">
                    {suppliers.map((s) => (
                      <div key={s.id} className="p-4 flex flex-wrap justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-sm text-[#111111] dark:text-[#F5F5F5]">{s.name}</p>
                          <p className="text-[#525252] dark:text-[#A3A3A3]">
                            {s.contactPerson} · {s.phone} · {s.location}
                          </p>
                          <p className="text-[#525252] dark:text-[#A3A3A3] mt-1">
                            MOQ: {s.moq || 'N/A'} · Terms: {s.deliveryTerms || 'Standard'}
                          </p>
                        </div>
                        <div className="text-right font-mono-num">
                          <p className="font-bold text-sm text-[#111111] dark:text-[#F5F5F5]">{s.weightedScore} / 5.0</p>
                          <p className="font-semibold text-[#111111] dark:text-[#B7F500]">{s.status}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SALES REPORTS */}
              {activeTab === 'sales-reports' && (
                <SalesReportsTab orders={orders} products={products} theme={theme} />
              )}

              {/* EXPENSES & BUDGET */}
              {activeTab === 'expenses' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="p-4 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">Earned Revenue</p>
                      <p className="font-mono-num text-xl font-bold text-[#111111] dark:text-[#F5F5F5]">{formatBDT(summary.earnedRevenue)}</p>
                    </div>
                    <div className="p-4 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">Gross Profit (Earned − COGS)</p>
                      <p className="font-mono-num text-xl font-bold text-[#111111] dark:text-[#F5F5F5]">{formatBDT(summary.grossProfit)}</p>
                    </div>
                    <div className="p-4 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">Operating Expenses</p>
                      <p className="font-mono-num text-xl font-bold text-[#111111] dark:text-[#F5F5F5]">{formatBDT(summary.operatingExpenses)}</p>
                    </div>
                    <div className="p-4 border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515]">
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">Est. Operating Profit</p>
                      <p className="font-mono-num text-xl font-bold text-[#111111] dark:text-[#F5F5F5]">
                        {formatBDT(summary.estimatedOperatingProfit)}
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={handleAddExpense}
                    className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-[#FAFAFA] dark:bg-[#1A1A1A] grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
                  >
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                      className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      value={expDesc}
                      onChange={(e) => setExpDesc(e.target.value)}
                      placeholder="Expense description"
                      className="sm:col-span-2 border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        required
                        min={1}
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="BDT"
                        className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 font-mono-num"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] font-semibold whitespace-nowrap"
                      >
                        Record
                      </button>
                    </div>
                  </form>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-3">
                      <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                        Recorded Business Expenses ({expenses.length})
                      </h3>
                      <div className="divide-y divide-[#F4F4F4] dark:divide-[#242424] text-xs">
                        {expenses.map((ex) => (
                          <div key={ex.id} className="py-2 flex justify-between gap-3">
                            <div>
                              <p className="font-semibold text-[#111111] dark:text-[#F5F5F5]">{ex.description}</p>
                              <p className="text-[#525252] dark:text-[#A3A3A3]">
                                {ex.date} · {ex.category}
                              </p>
                            </div>
                            <span className="font-mono-num font-bold text-[#111111] dark:text-[#F5F5F5]">{formatBDT(ex.amount)}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-3">
                      <h3 className="font-display text-sm font-bold text-[#111111] dark:text-[#F5F5F5]">
                        Blueprint §9.1 Base Launch Budget Plan (৳150,000)
                      </h3>
                      <div className="divide-y divide-[#F4F4F4] dark:divide-[#242424] text-xs">
                        {BLUEPRINT_LAUNCH_BUDGET.map((row) => (
                          <div key={row.category} className="py-2 flex justify-between">
                            <span className="text-[#292929] dark:text-[#D4D4D4]">{row.category}</span>
                            <span className="font-mono-num font-semibold text-[#111111] dark:text-[#F5F5F5]">{formatBDT(row.plannedBdt)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* COUPONS */}
              {activeTab === 'coupons' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleAddCoupon}
                    className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-[#FAFAFA] dark:bg-[#1A1A1A] grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
                  >
                    <input
                      required
                      value={cpnCode}
                      onChange={(e) => setCpnCode(e.target.value)}
                      placeholder="Coupon Code (e.g. SYLHET150)"
                      className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 uppercase font-mono-num"
                    />
                    <input
                      type="number"
                      required
                      value={cpnValue}
                      onChange={(e) => setCpnValue(e.target.value)}
                      placeholder="Fixed BDT Discount"
                      className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 font-mono-num"
                    />
                    <input
                      type="number"
                      required
                      value={cpnMin}
                      onChange={(e) => setCpnMin(e.target.value)}
                      placeholder="Min Order BDT"
                      className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 font-mono-num"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded bg-[#111111] dark:bg-[#B7F500] text-white dark:text-[#111111] font-semibold"
                    >
                      Create Coupon
                    </button>
                  </form>

                  <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg bg-white dark:bg-[#151515] divide-y divide-[#E5E5E5] dark:divide-[#2A2A2A]">
                    {coupons.map((c) => (
                      <div key={c.id} className="p-4 flex justify-between text-xs">
                        <div>
                          <p className="font-mono-num font-bold text-sm text-[#111111] dark:text-[#F5F5F5]">{c.code}</p>
                          <p className="text-[#525252] dark:text-[#A3A3A3]">{c.description}</p>
                        </div>
                        <span className="font-mono-num font-semibold text-[#111111] dark:text-[#F5F5F5]">
                          {c.discountType === 'percent' ? `${c.value}%` : formatBDT(c.value)} (Min {formatBDT(c.minOrderAmount)})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* CUSTOMERS, REVIEWS & SUPPORT INBOX */}
              {activeTab === 'customers' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-3">
                      <h2 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
                        Registered Customers ({customers.length})
                      </h2>
                      <div className="divide-y divide-[#F4F4F4] dark:divide-[#242424] text-xs">
                        {customers.map((c) => (
                          <div key={c.id} className="py-2.5">
                            <p className="font-bold text-[#111111] dark:text-[#F5F5F5]">{c.name}</p>
                            <p className="text-[#525252] dark:text-[#A3A3A3] font-mono-num">
                              {c.email} · {c.phone}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-3">
                      <h2 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
                        Genuine Product Reviews ({reviews.length})
                      </h2>
                      {reviews.length === 0 ? (
                        <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">No customer reviews submitted yet.</p>
                      ) : (
                        <div className="divide-y divide-[#F4F4F4] dark:divide-[#242424] text-xs">
                          {reviews.map((r) => (
                            <div key={r.id} className="py-2.5">
                              <p className="font-bold text-[#111111] dark:text-[#F5F5F5]">
                                {r.productName} ({r.rating}/5)
                              </p>
                              <p className="text-[#525252] dark:text-[#A3A3A3]">
                                {r.customerName}: {r.comment}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    data-testid="admin-support-inbox"
                    className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-3"
                  >
                    <h2 className="font-display text-base font-bold text-[#111111] dark:text-[#F5F5F5]">
                      Customer Support Messages ({contactMessages.length})
                    </h2>
                    {contactMessages.length === 0 ? (
                      <p className="text-xs text-[#525252] dark:text-[#A3A3A3]">
                        No support messages submitted via Contact Us yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#F4F4F4] dark:divide-[#242424] text-xs">
                        {contactMessages.map((m) => (
                          <div key={m.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1 min-w-0 flex-1">
                              <p className="font-mono-num font-bold text-[#111111] dark:text-[#F5F5F5]">
                                {m.ticketNumber} · {m.subject || 'General Support'}
                              </p>
                              <p className="text-[#525252] dark:text-[#A3A3A3]">
                                {m.name} · <span className="font-mono-num">{m.phone}</span>
                                {m.email ? ` · ${m.email}` : ''}
                              </p>
                              <p className="text-[#292929] dark:text-[#D4D4D4] leading-relaxed">{m.message}</p>
                            </div>
                            <select
                              aria-label={`Status for ${m.ticketNumber}`}
                              value={m.status}
                              onChange={(e) =>
                                handleUpdateContactStatus(m.id, e.target.value as ContactMessage['status'])
                              }
                              className="border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-2.5 py-1.5 text-xs font-semibold shrink-0"
                            >
                              <option value="New">New</option>
                              <option value="Reviewed">Reviewed</option>
                              <option value="Resolved">Resolved</option>
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SETTINGS */}
              {activeTab === 'settings' && settings && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api.adminUpdateSettings(settings);
                    setStatusBanner('Store settings updated.');
                    onCatalogRefresh();
                  }}
                  className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-6 bg-white dark:bg-[#151515] space-y-4 text-xs"
                >
                  <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5]">
                    Storefront &amp; Delivery Rate Settings
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Announcement Bar (English)</label>
                      <input
                        value={settings.announcementText}
                        onChange={(e) =>
                          setSettings({ ...settings, announcementText: e.target.value })
                        }
                        className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Free Shipping Threshold (BDT)</label>
                      <input
                        type="number"
                        value={settings.freeShippingThreshold}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            freeShippingThreshold: Number(e.target.value),
                          })
                        }
                        className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Dhaka Metro Shipping (BDT)</label>
                      <input
                        type="number"
                        value={settings.dhakaMetroShipping}
                        onChange={(e) =>
                          setSettings({ ...settings, dhakaMetroShipping: Number(e.target.value) })
                        }
                        className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#111111] dark:text-[#D4D4D4] mb-1">Nationwide Shipping (BDT)</label>
                      <input
                        type="number"
                        value={settings.nationwideShipping}
                        onChange={(e) =>
                          setSettings({ ...settings, nationwideShipping: Number(e.target.value) })
                        }
                        className="w-full border border-[#D4D4D4] dark:border-[#3A3A3A] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] rounded px-3 py-2 font-mono-num"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded bg-[#B7F500] text-[#111111] font-bold hover:bg-[#A6DE00]"
                  >
                    Save Store Settings
                  </button>
                </form>
              )}

              {/* AUDIT LOGS */}
              {activeTab === 'audit' && (
                <div className="border border-[#E5E5E5] dark:border-[#2A2A2A] rounded-lg p-5 bg-white dark:bg-[#151515] space-y-4">
                  <h2 className="font-display text-lg font-bold text-[#111111] dark:text-[#F5F5F5] flex items-center gap-2">
                    <FileText className="w-5 h-5" /> Admin Action Audit Logs ({auditLogs.length})
                  </h2>
                  <div className="divide-y divide-[#F4F4F4] dark:divide-[#242424] text-xs">
                    {auditLogs.map((log) => (
                      <div key={log.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                        <div className="text-[#292929] dark:text-[#D4D4D4]">
                          <span className="font-bold text-[#111111] dark:text-[#F5F5F5]">{log.action}</span> ·{' '}
                          <span className="font-mono-num">{log.target}</span> — {log.details}
                        </div>
                        <span className="text-[#525252] dark:text-[#A3A3A3] font-mono-num">
                          {log.actor} · {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
