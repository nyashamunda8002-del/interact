import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth';
import {
  ArrowRight,
  BarChart3,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Search,
  Shirt,
  ShoppingBag,
  Store,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  calculateItemsTotalCost,
  getProductPrice,
  REGALIA_PRODUCTS,
  REGALIA_SIZES,
} from '../data/products';
import { auth, db, googleProvider, handleFirestoreError, OperationType, PRIMARY_ADMIN_EMAIL } from '../firebase';
import type { OrderRecord, OrderStatus, RegaliaProductId, RegaliaSize } from '../types/regalia';
import {
  computeRegaliaMatrix,
  exportOrdersToCsv,
  exportOrdersToExcel,
  exportOrdersToPdf,
  exportSingleOrderPdf,
} from '../utils/exportOrders';
import { InteractEmblem } from './Navbar';

interface AdminDashboardProps {
  user: User | null;
  isAuthorizedAdmin: boolean;
  isCheckingAdmin: boolean;
  onBackToStore: () => void;
  onLogout: () => Promise<void>;
}

type AdminSection = 'dashboard' | 'orders' | 'statistics' | 'executives';

interface ExecutiveDoc {
  id: string;
  email: string;
  role: string;
}

export function AdminDashboard({
  user,
  isAuthorizedAdmin,
  isCheckingAdmin,
  onBackToStore,
  onLogout,
}: AdminDashboardProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);
  const [connectingDb, setConnectingDb] = useState<boolean>(false);
  const [connectDbError, setConnectDbError] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState<boolean>(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [productFilter, setProductFilter] = useState<'all' | RegaliaProductId>('all');
  const [sizeFilter, setSizeFilter] = useState<'all' | RegaliaSize>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');

  // Row mutations & member detail view
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<OrderRecord | null>(null);

  // Matrix filter
  const [matrixScope, setMatrixScope] = useState<'all' | 'pending_confirmed'>('all');

  // Executives management (primary admin)
  const isPrimaryAdmin = Boolean(
    user && user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() && user.emailVerified
  );
  const [executives, setExecutives] = useState<ExecutiveDoc[]>([]);
  const [newExecUid, setNewExecUid] = useState('');
  const [newExecEmail, setNewExecEmail] = useState('');
  const [execError, setExecError] = useState<string | null>(null);
  const [savingExec, setSavingExec] = useState(false);

  if (firestoreError) {
    throw firestoreError;
  }

  useEffect(() => {
    if (!user || !isAuthorizedAdmin) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const ordersPath = 'orders';
    const q = query(collection(db, ordersPath), orderBy('createdAt', 'desc'), limit(500));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: OrderRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            firstName: String(data.firstName ?? ''),
            surname: String(data.surname ?? ''),
            username: String(data.username ?? ''),
            items: Array.isArray(data.items)
              ? data.items.map((raw: Record<string, unknown>) => ({
                  productId: (String(raw?.productId ?? 'hood') as RegaliaProductId),
                  productName: String(raw?.productName ?? ''),
                  size: (String(raw?.size ?? 'L') as RegaliaSize),
                  quantity: Number(raw?.quantity ?? 1) || 1,
                }))
              : [],
            totalQuantity: Number(data.totalQuantity ?? 0),
            status: (typeof data.status === 'string' ? data.status : 'Pending') as OrderStatus,
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setOrders(next);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        try {
          handleFirestoreError(error, OperationType.LIST, ordersPath);
        } catch (wrapped) {
          setFirestoreError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return unsubscribe;
  }, [user, isAuthorizedAdmin]);

  useEffect(() => {
    if (!isPrimaryAdmin || activeSection !== 'executives') return;

    const loadExecutives = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
        setExecutives(
          snap.docs.map((d) => ({
            id: d.id,
            email: String(d.data().email ?? ''),
            role: String(d.data().role ?? 'executive'),
          }))
        );
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.LIST, 'admins');
        } catch (wrapped) {
          setFirestoreError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    };

    void loadExecutives();
  }, [isPrimaryAdmin, activeSection]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (productFilter !== 'all' && !order.items.some((item) => item.productId === productFilter)) {
        return false;
      }
      if (sizeFilter !== 'all' && !order.items.some((item) => item.size === sizeFilter)) {
        return false;
      }
      if (q) {
        const fullName = `${order.firstName} ${order.surname}`.toLowerCase();
        const uname = order.username.toLowerCase();
        const idMatch = order.id.toLowerCase().includes(q);
        if (!fullName.includes(q) && !uname.includes(q) && !idMatch) {
          return false;
        }
      }
      return true;
    });
  }, [orders, searchQuery, productFilter, sizeFilter, statusFilter]);

  const stats = useMemo(() => {
    const uniqueMembers = new Set(
      orders.map((o) => o.username.trim().toLowerCase() || `${o.firstName}-${o.surname}`.toLowerCase())
    ).size;
    const totalOrders = orders.length;
    const totalItems = orders.reduce((sum, o) => sum + o.totalQuantity, 0);
    const pendingOrders = orders.filter((o) => o.status === 'Pending').length;
    return { uniqueMembers, totalOrders, totalItems, pendingOrders };
  }, [orders]);

  const allTotals = useMemo(() => computeRegaliaMatrix(orders), [orders]);
  const filteredSummary = useMemo(() => computeRegaliaMatrix(filteredOrders), [filteredOrders]);

  const matrixReport = useMemo(() => {
    const scopedOrders =
      matrixScope === 'all'
        ? orders
        : orders.filter((o) => o.status === 'Pending' || o.status === 'Confirmed');
    return computeRegaliaMatrix(scopedOrders);
  }, [orders, matrixScope]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    productFilter !== 'all' ||
    sizeFilter !== 'all' ||
    statusFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setProductFilter('all');
    setSizeFilter('all');
    setStatusFilter('all');
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingOrderId(orderId);
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    const path = `orders/${orderId}`;
    try {
      await deleteDoc(doc(db, 'orders', orderId));
      setConfirmDeleteId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleAddExecutive = async (e: FormEvent) => {
    e.preventDefault();
    setExecError(null);
    const uid = newExecUid.trim();
    const email = newExecEmail.trim();

    if (!/^[a-zA-Z0-9_-]{6,128}$/.test(uid)) {
      setExecError('Enter a valid Firebase User UID (6–128 alphanumeric characters).');
      return;
    }
    if (!email.includes('@') || email.length < 3 || email.length > 120) {
      setExecError('Enter a valid Google email address.');
      return;
    }

    setSavingExec(true);
    try {
      await setDoc(doc(db, 'admins', uid), {
        email,
        role: 'executive',
        addedAt: serverTimestamp(),
      });
      setExecutives((prev) => [
        ...prev.filter((item) => item.id !== uid),
        { id: uid, email, role: 'executive' },
      ]);
      setNewExecUid('');
      setNewExecEmail('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
    } finally {
      setSavingExec(false);
    }
  };

  const handleRemoveExecutive = async (uid: string) => {
    try {
      await deleteDoc(doc(db, 'admins', uid));
      setExecutives((prev) => prev.filter((item) => item.id !== uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
    }
  };

  const formatTimestamp = (order: OrderRecord) => {
    if (!order.createdAt) return 'Just now';
    const d = order.createdAt.toDate();
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const statusTextStyle = (status: OrderStatus) => {
    if (status === 'Collected') return 'text-[#16A34A] bg-emerald-50 border-emerald-200';
    if (status === 'Confirmed') return 'text-[#1D63DC] bg-blue-50 border-blue-200';
    return 'text-[#B45309] bg-amber-50 border-amber-200';
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex bg-[#F5F7FA]">
      {/* Left Deep Navy Sidebar matching mockup */}
      <aside className="w-60 bg-[#0B2545] text-white hidden lg:flex flex-col shrink-0">
        <div className="p-5 border-b border-white/10 flex items-center gap-2.5">
          <InteractEmblem className="w-8 h-8 text-sky-300 shrink-0" />
          <div className="leading-tight">
            <p className="text-sm font-bold tracking-wide text-white">INTERACT</p>
            <p className="text-xs font-semibold text-sky-300">CLUB</p>
          </div>
        </div>

        <nav className="flex-1 p-3.5 space-y-1">
          <button
            type="button"
            onClick={() => setActiveSection('dashboard')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeSection === 'dashboard'
                ? 'bg-[#1D63DC] text-white font-semibold'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('orders')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeSection === 'orders'
                ? 'bg-[#1D63DC] text-white font-semibold'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span>Orders</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('statistics')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeSection === 'statistics'
                ? 'bg-[#1D63DC] text-white font-semibold'
                : 'text-slate-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>Statistics</span>
          </button>

          {isPrimaryAdmin && (
            <button
              type="button"
              onClick={() => setActiveSection('executives')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === 'executives'
                  ? 'bg-[#1D63DC] text-white font-semibold'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Executives</span>
            </button>
          )}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <div className="px-2 pb-1">
            <p className="text-[11px] text-slate-400">Executive Session</p>
            <p className="text-xs font-mono text-slate-100 truncate mt-0.5">
              {user?.email || 'Not Connected'}
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToStore}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <Store className="w-4 h-4 shrink-0" />
            <span>Member Storefront</span>
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Action Bar */}
        <div className="bg-white border-b border-slate-200 px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F1F5F9] text-[#0B2545] flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">Executive Dashboard</h1>
              <p className="text-xs text-slate-500">
                Manage orders and view club regalia statistics
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => exportOrdersToCsv(filteredOrders)}
              disabled={filteredOrders.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0B2545] bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => exportOrdersToExcel(filteredOrders)}
              disabled={filteredOrders.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0B2545] bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() => exportOrdersToPdf(filteredOrders)}
              disabled={filteredOrders.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#163A6C] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Mobile Section Switcher */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-2.5 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveSection('dashboard')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
              activeSection === 'dashboard'
                ? 'bg-[#1D63DC] text-white'
                : 'text-slate-600 bg-slate-100'
            }`}
          >
            Dashboard
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('orders')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
              activeSection === 'orders'
                ? 'bg-[#1D63DC] text-white'
                : 'text-slate-600 bg-slate-100'
            }`}
          >
            Orders
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('statistics')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
              activeSection === 'statistics'
                ? 'bg-[#1D63DC] text-white'
                : 'text-slate-600 bg-slate-100'
            }`}
          >
            Statistics
          </button>
          {isPrimaryAdmin && (
            <button
              type="button"
              onClick={() => setActiveSection('executives')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                activeSection === 'executives'
                  ? 'bg-[#1D63DC] text-white'
                  : 'text-slate-600 bg-slate-100'
              }`}
            >
              Executives
            </button>
          )}
          <button
            type="button"
            onClick={() => void onLogout()}
            className="ml-auto px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 whitespace-nowrap cursor-pointer"
          >
            Logout
          </button>
        </div>

        <div className="p-6 lg:p-8 space-y-6 max-w-[1440px] w-full">
          {!isAuthorizedAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  {isCheckingAdmin
                    ? 'Checking database permissions...'
                    : user
                      ? `Signed in as ${user.email} (not authorized)`
                      : 'Connect Executive Google Account to Sync Orders'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {user
                    ? `Please switch to the authorized executive account (${PRIMARY_ADMIN_EMAIL}) to load saved Firestore orders.`
                    : `Firebase security rules require one-time executive Google verification (${PRIMARY_ADMIN_EMAIL}) to stream live orders.`}
                </p>
                {connectDbError && <p className="text-xs text-red-600 mt-1.5">{connectDbError}</p>}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {user && (
                  <button
                    type="button"
                    onClick={() => void signOut(auth)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    Sign Out Google
                  </button>
                )}
                {showRedirectFallback && (
                  <button
                    type="button"
                    disabled={connectingDb || isCheckingAdmin}
                    onClick={async () => {
                      setConnectDbError(null);
                      setConnectingDb(true);
                      try {
                        await signInWithRedirect(auth, googleProvider);
                      } catch (err) {
                        const msg =
                          err instanceof Error && typeof err.message === 'string'
                            ? err.message
                            : 'Unable to start Google redirect sign-in.';
                        setConnectDbError(msg);
                        setConnectingDb(false);
                      }
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-[#0B2545] bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                  >
                    Try Redirect Sign-In
                  </button>
                )}
                <button
                  type="button"
                  disabled={connectingDb || isCheckingAdmin}
                  onClick={async () => {
                    setConnectDbError(null);
                    setShowRedirectFallback(false);
                    setConnectingDb(true);
                    try {
                      await signInWithPopup(auth, googleProvider);
                    } catch (err) {
                      const code =
                        err && typeof err === 'object' && 'code' in err
                          ? String((err as { code?: unknown }).code ?? '')
                          : '';
                      const rawMsg =
                        err instanceof Error && typeof err.message === 'string'
                          ? err.message
                          : err && typeof err === 'object' && 'message' in err
                            ? String((err as { message?: unknown }).message ?? '')
                            : '';

                      if (code === 'auth/popup-blocked') {
                        setShowRedirectFallback(true);
                        setConnectDbError(
                          'Your browser blocked the Google sign-in pop-up. Allow pop-ups for this site or click Try Redirect Sign-In.'
                        );
                      } else if (
                        code === 'auth/popup-closed-by-user' ||
                        code === 'auth/cancelled-popup-request'
                      ) {
                        setShowRedirectFallback(true);
                        setConnectDbError(
                          'Sign-in window closed before completing. Click Connect Database again or use Try Redirect Sign-In.'
                        );
                      } else if (code === 'auth/unauthorized-domain') {
                        setConnectDbError(
                          `Domain "${window.location.hostname}" is not authorized in Firebase Authentication yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.`
                        );
                      } else {
                        setConnectDbError(rawMsg || 'Unable to connect Google account.');
                      }
                    } finally {
                      setConnectingDb(false);
                    }
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1D63DC] hover:bg-[#1E56BE] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  {connectingDb ? 'Connecting...' : 'Connect Database'}
                </button>
              </div>
            </div>
          )}

          {/* 4-Column Vibrant KPI Row matching mockup */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-[#1D63DC] text-white rounded-xl p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-2xl font-extrabold tabular-nums leading-none">
                  {stats.uniqueMembers}
                </p>
                <p className="text-xs font-medium text-blue-100 mt-1.5">Total Members</p>
              </div>
            </div>

            <div className="bg-[#0B2545] text-white rounded-xl p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div>
                <p className="text-2xl font-extrabold tabular-nums leading-none">
                  {stats.totalOrders}
                </p>
                <p className="text-xs font-medium text-slate-300 mt-1.5">Total Orders</p>
              </div>
            </div>

            <div className="bg-[#E0F2FE] text-[#0B2545] border border-sky-200 rounded-xl p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-lg bg-[#0B2545]/10 flex items-center justify-center shrink-0">
                <Shirt className="w-6 h-6 text-[#1D63DC]" />
              </div>
              <div>
                <p className="text-2xl font-extrabold tabular-nums leading-none">
                  {stats.totalItems}
                </p>
                <p className="text-xs font-semibold text-slate-600 mt-1.5">Total Items</p>
              </div>
            </div>

            <div className="bg-[#16A34A] text-white rounded-xl p-5 flex items-center gap-4">
              <div className="w-11 h-11 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <p className="text-2xl font-extrabold tabular-nums leading-none">
                  {stats.pendingOrders}
                </p>
                <p className="text-xs font-medium text-emerald-100 mt-1.5">Pending Orders</p>
              </div>
            </div>
          </div>

          {activeSection === 'dashboard' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* All Orders Card */}
              <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[#0F172A]">All Submitted Orders</h2>
                    <span className="px-2 py-0.5 text-[11px] font-mono font-semibold bg-slate-100 text-[#0B2545] rounded-full tabular-nums">
                      {orders.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('orders')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D63DC] hover:underline cursor-pointer"
                  >
                    <span>Filter &amp; Manage</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {loading ? (
                  <div className="p-5 space-y-3">
                    {[1, 2, 3].map((r) => (
                      <div key={r} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : !isAuthorizedAdmin ? (
                  <div className="p-10 text-center">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      Connect your executive Google account to view orders
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Click <span className="font-semibold text-[#1D63DC]">Connect Database</span>{' '}
                      above to load all submitted member regalia orders.
                    </p>
                  </div>
                ) : orders.length === 0 ? (
                  <div className="p-10 text-center">
                    <p className="text-sm font-semibold text-[#0F172A]">No orders submitted yet</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Submitted member regalia orders will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                          <th className="py-2.5 px-4">#</th>
                          <th className="py-2.5 px-4">Member &amp; Username</th>
                          <th className="py-2.5 px-4">Regalia Wanted</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">PDF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {orders.map((order, idx) => (
                          <tr key={order.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 text-xs font-mono text-slate-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedOrderDetail(order)}
                                className="text-left group cursor-pointer"
                              >
                                <div className="text-xs font-semibold text-[#0F172A] group-hover:text-[#1D63DC]">
                                  {order.firstName} {order.surname}
                                </div>
                                <div className="text-[11px] font-mono text-[#1D63DC]">
                                  @{order.username.replace(/^@/, '')}
                                </div>
                              </button>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700">
                              {order.items
                                .map((i) => `${i.productName.replace(/^Club /, '')} (${i.size} x${i.quantity})`)
                                .join(', ')}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs font-bold text-[#0B2545] tabular-nums whitespace-nowrap">
                              ${calculateItemsTotalCost(order.items)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${statusTextStyle(order.status)}`}
                              >
                                {order.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => exportSingleOrderPdf(order)}
                                title={`Download PDF for ${order.firstName} ${order.surname}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0B2545] bg-slate-100 hover:bg-[#0B2545] hover:text-white rounded-md transition-colors cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>PDF</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Regalia Statistics 4-Product Visual Breakdown Card matching mockup */}
              <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#0F172A]">Regalia Statistics</h2>
                  <button
                    type="button"
                    onClick={() => setActiveSection('statistics')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D63DC] hover:underline cursor-pointer"
                  >
                    <span>View Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-4 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-3">
                  {REGALIA_PRODUCTS.map((product) => (
                    <div
                      key={product.id}
                      className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-3 text-center flex flex-col items-center"
                    >
                      <div className="w-full aspect-[16/10] bg-white rounded-md border border-slate-100 p-1 overflow-hidden mb-2">
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <p className="text-xs font-semibold text-slate-600">
                        {product.name.replace(/^Club /, '')}s · ${product.price}
                      </p>
                      <p className="text-xl font-extrabold text-[#0B2545] tabular-nums mt-0.5">
                        {allTotals.productTotals[product.id]}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                        ${allTotals.productRevenue[product.id]} total
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'orders' && (
            <>
              {/* Search & Filter Toolbar */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search member name, username, or order ID..."
                    className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#0B2545]"
                  />
                </div>

                <select
                  aria-label="Filter by regalia product"
                  value={productFilter}
                  onChange={(e) => setProductFilter(e.target.value as 'all' | RegaliaProductId)}
                  className="h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B2545]"
                >
                  <option value="all">All Regalia</option>
                  {REGALIA_PRODUCTS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by size"
                  value={sizeFilter}
                  onChange={(e) => setSizeFilter(e.target.value as 'all' | RegaliaSize)}
                  className="h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B2545]"
                >
                  <option value="all">All Sizes</option>
                  {REGALIA_SIZES.map((s) => (
                    <option key={s} value={s}>
                      Size {s}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
                  className="h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#0B2545]"
                >
                  <option value="all">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Collected">Collected</option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="h-10 px-3 text-xs font-semibold text-slate-600 hover:text-[#0B2545] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {/* Quick Filtered Totals */}
              <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  <span className="font-semibold text-slate-500">
                    Filtered Totals ({filteredOrders.length}{' '}
                    {filteredOrders.length === 1 ? 'order' : 'orders'}):
                  </span>
                  {REGALIA_PRODUCTS.map((p) => (
                    <span key={p.id} className="text-slate-700">
                      <span className="font-medium">{p.name.replace(/^Club /, '')}:</span>{' '}
                      <span className="font-mono font-bold text-[#0B2545] tabular-nums">
                        {filteredSummary.productTotals[p.id]}
                      </span>
                    </span>
                  ))}
                  <span className="text-slate-300" aria-hidden="true">
                    |
                  </span>
                  {REGALIA_SIZES.map((s) => (
                    <span key={s} className="text-slate-700">
                      <span className="font-medium">{s}:</span>{' '}
                      <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                        {filteredSummary.sizeTotals[s]}
                      </span>
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('statistics')}
                  className="text-xs font-semibold text-[#1D63DC] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Full Matrix
                </button>
              </div>

              {/* Full Orders Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {loading ? (
                  <div className="p-6 space-y-3">
                    {[1, 2, 3, 4].map((row) => (
                      <div key={row} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : !isAuthorizedAdmin ? (
                  <div className="p-12 text-center">
                    <p className="text-base font-semibold text-[#0F172A]">
                      Connect your executive Google account to view orders
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      Click <span className="font-semibold text-[#1D63DC]">Connect Database</span>{' '}
                      above to load and manage all submitted regalia orders.
                    </p>
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div className="p-12 text-center">
                    <p className="text-base font-semibold text-[#0F172A]">
                      {orders.length === 0
                        ? 'No regalia orders submitted yet'
                        : 'No orders match the current filters'}
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      {orders.length === 0
                        ? 'Orders submitted in the Member Storefront appear here automatically.'
                        : 'Try clearing or adjusting your search query and filters.'}
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#0B2545] rounded-lg cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                          <th className="py-3 px-4">Date &amp; Ref</th>
                          <th className="py-3 px-4">First Name</th>
                          <th className="py-3 px-4">Surname</th>
                          <th className="py-3 px-4">Username</th>
                          <th className="py-3 px-4">Regalia Wanted</th>
                          <th className="py-3 px-4 text-right">Qty</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredOrders.map((order) => (
                          <tr key={order.id} className="hover:bg-slate-50/70 align-top">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="text-xs font-medium text-[#0F172A] tabular-nums">
                                {formatTimestamp(order)}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                #{order.id.slice(0, 8).toUpperCase()}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                              {order.firstName}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                              {order.surname}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#1D63DC] whitespace-nowrap">
                              @{order.username.replace(/^@/, '')}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="space-y-1">
                                {order.items.map((item, idx) => (
                                  <div
                                    key={`${order.id}-${item.productId}-${item.size}-${idx}`}
                                    className="text-xs text-slate-700"
                                  >
                                    <span className="font-semibold text-[#0F172A]">
                                      {item.productName}
                                    </span>
                                    <span className="text-slate-400 mx-1.5" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="font-medium">Size {item.size}</span>
                                    <span className="text-slate-400 mx-1.5" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="font-mono font-semibold text-[#0B2545] tabular-nums">
                                      x{item.quantity}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-[#0B2545] tabular-nums whitespace-nowrap">
                              {order.totalQuantity}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                              ${calculateItemsTotalCost(order.items)}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <select
                                aria-label={`Status for ${order.firstName} ${order.surname}`}
                                disabled={updatingOrderId === order.id}
                                value={order.status}
                                onChange={(e) =>
                                  handleStatusChange(order.id, e.target.value as OrderStatus)
                                }
                                className={`h-8 px-2.5 text-xs font-semibold rounded-md border focus:outline-none cursor-pointer ${statusTextStyle(order.status)}`}
                              >
                                <option value="Pending">Pending</option>
                                <option value="Confirmed">Confirmed</option>
                                <option value="Collected">Collected</option>
                              </select>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {confirmDeleteId === order.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={updatingOrderId === order.id}
                                    onClick={() => handleDeleteOrder(order.id)}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedOrderDetail(order)}
                                    title={`View details for ${order.firstName} ${order.surname}`}
                                    aria-label={`View details for ${order.firstName} ${order.surname}`}
                                    className="p-1.5 text-slate-500 hover:text-[#1D63DC] hover:bg-blue-50 rounded transition-colors cursor-pointer"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => exportSingleOrderPdf(order)}
                                    title={`Download PDF for ${order.firstName} ${order.surname}`}
                                    aria-label={`Download PDF for ${order.firstName} ${order.surname}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0B2545] bg-slate-100 hover:bg-[#0B2545] hover:text-white rounded transition-colors cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>PDF</span>
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Delete order for ${order.firstName} ${order.surname}`}
                                    onClick={() => setConfirmDeleteId(order.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {activeSection === 'statistics' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#0F172A]">
                    Regalia &amp; Size Totals Matrix
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Calculated total quantities for each regalia item across sizes L, XL, 2XL, and 3XL.
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setMatrixScope('all')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      matrixScope === 'all'
                        ? 'bg-white text-[#0B2545] shadow-sm'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    All Orders
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatrixScope('pending_confirmed')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      matrixScope === 'pending_confirmed'
                        ? 'bg-white text-[#0B2545] shadow-sm'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    Uncollected Only
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3.5 px-6">Regalia Garment</th>
                      <th className="py-3.5 px-4 text-right">Price</th>
                      {REGALIA_SIZES.map((size) => (
                        <th key={size} className="py-3.5 px-4 text-right tabular-nums">
                          {size}
                        </th>
                      ))}
                      <th className="py-3.5 px-4 text-right">Total Qty</th>
                      <th className="py-3.5 px-6 text-right">Total Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {REGALIA_PRODUCTS.map((product) => (
                      <tr key={product.id} className="hover:bg-slate-50/70">
                        <td className="py-4 px-6">
                          <div className="font-semibold text-[#0F172A]">{product.name}</div>
                          <div className="text-xs text-slate-500">{product.category}</div>
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          ${product.price}
                        </td>
                        {REGALIA_SIZES.map((size) => (
                          <td
                            key={size}
                            className="py-4 px-4 text-right font-mono text-sm text-slate-700 tabular-nums"
                          >
                            {matrixReport.matrix[product.id][size]}
                          </td>
                        ))}
                        <td className="py-4 px-4 text-right font-mono font-bold text-[#0B2545] tabular-nums">
                          {matrixReport.productTotals[product.id]}
                        </td>
                        <td className="py-4 px-6 text-right font-mono font-bold text-[#0F172A] tabular-nums">
                          ${matrixReport.productRevenue[product.id]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#F8FAFC] border-t border-slate-200 font-bold">
                      <td className="py-4 px-6 text-[#0F172A]">Total by Size</td>
                      <td className="py-4 px-4 text-right text-slate-400">—</td>
                      {REGALIA_SIZES.map((size) => (
                        <td
                          key={size}
                          className="py-4 px-4 text-right font-mono text-[#0B2545] tabular-nums"
                        >
                          {matrixReport.sizeTotals[size]}
                        </td>
                      ))}
                      <td className="py-4 px-4 text-right font-mono text-base text-[#0B2545] tabular-nums">
                        {matrixReport.grandTotal}
                      </td>
                      <td className="py-4 px-6 text-right font-mono text-base text-[#0F172A] tabular-nums">
                        ${matrixReport.grandRevenue}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {activeSection === 'executives' && isPrimaryAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-lg font-bold text-[#0F172A]">Authorized Executives</h2>
                <p className="text-xs text-slate-500 mt-0.5 mb-5">
                  Executives listed below can sign in to view and manage club regalia orders.
                </p>

                <div className="divide-y divide-slate-100 border-t border-slate-200">
                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A] font-mono">
                        {PRIMARY_ADMIN_EMAIL}
                      </p>
                      <p className="text-xs text-slate-500">Primary Administrator</p>
                    </div>
                    <span className="text-xs font-medium text-[#0B2545]">Owner</span>
                  </div>

                  {executives.map((exec) => (
                    <div
                      key={exec.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] font-mono truncate">
                          {exec.email}
                        </p>
                        <p className="text-xs text-slate-500 font-mono truncate">UID: {exec.id}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveExecutive(exec.id)}
                        className="text-xs font-medium text-red-600 hover:underline cursor-pointer shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleAddExecutive}
                className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-[#0B2545]" />
                  <h3 className="text-base font-bold text-[#0F172A]">Add Executive</h3>
                </div>
                <p className="text-xs text-slate-500">
                  Grant another club executive access using their Firebase User UID and Google email.
                </p>

                <div>
                  <label htmlFor="exec-uid" className="block text-xs font-semibold text-slate-700 mb-1">
                    Firebase User UID
                  </label>
                  <input
                    id="exec-uid"
                    type="text"
                    required
                    value={newExecUid}
                    onChange={(e) => setNewExecUid(e.target.value)}
                    placeholder="e.g. aBcDeFg12345..."
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
                  />
                </div>

                <div>
                  <label htmlFor="exec-email" className="block text-xs font-semibold text-slate-700 mb-1">
                    Executive Email
                  </label>
                  <input
                    id="exec-email"
                    type="email"
                    required
                    value={newExecEmail}
                    onChange={(e) => setNewExecEmail(e.target.value)}
                    placeholder="executive@example.com"
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0B2545]"
                  />
                </div>

                {execError && <p className="text-xs text-red-600">{execError}</p>}

                <button
                  type="submit"
                  disabled={savingExec}
                  className="w-full min-h-[40px] px-4 py-2 bg-[#0B2545] hover:bg-[#163A6C] disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {savingExec ? 'Saving...' : 'Grant Executive Access'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Member Details & Regalia Wanted Modal */}
      {selectedOrderDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-detail-title"
          className="fixed inset-0 z-50 bg-[#0B2545]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setSelectedOrderDetail(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0B2545] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h2 id="member-detail-title" className="text-base font-bold">
                  Member Details &amp; Regalia Wanted
                </h2>
                <p className="text-xs text-sky-200 font-mono mt-0.5">
                  Ref #{selectedOrderDetail.id.slice(0, 8).toUpperCase()} ·{' '}
                  {formatTimestamp(selectedOrderDetail)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close member details"
                onClick={() => setSelectedOrderDetail(null)}
                className="p-1.5 text-slate-300 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Person Details Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-[#F8FAFC] border border-slate-200 rounded-lg p-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    First Name
                  </p>
                  <p className="text-sm font-bold text-[#0F172A] mt-0.5">
                    {selectedOrderDetail.firstName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Surname
                  </p>
                  <p className="text-sm font-bold text-[#0F172A] mt-0.5">
                    {selectedOrderDetail.surname}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Username
                  </p>
                  <p className="text-sm font-mono font-bold text-[#1D63DC] mt-0.5">
                    @{selectedOrderDetail.username.replace(/^@/, '')}
                  </p>
                </div>
              </div>

              {/* Regalia Wanted Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Regalia Wanted
                  </h3>
                  <span
                    className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${statusTextStyle(selectedOrderDetail.status)}`}
                  >
                    {selectedOrderDetail.status}
                  </span>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                        <th className="py-2.5 px-3.5">Regalia</th>
                        <th className="py-2.5 px-3 text-center">Size</th>
                        <th className="py-2.5 px-3 text-right">Qty</th>
                        <th className="py-2.5 px-3.5 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedOrderDetail.items.map((item, idx) => {
                        const unitPrice = getProductPrice(item.productId);
                        return (
                          <tr key={`${selectedOrderDetail.id}-detail-${idx}`}>
                            <td className="py-2.5 px-3.5 font-semibold text-[#0F172A]">
                              {item.productName}{' '}
                              <span className="font-normal text-slate-400">(${unitPrice})</span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-medium text-slate-700">
                              {item.size}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#0B2545] tabular-nums">
                              x{item.quantity}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#0F172A] tabular-nums">
                              ${unitPrice * item.quantity}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-50 border-t border-slate-200 font-bold text-[#0B2545]">
                        <td colSpan={2} className="py-2.5 px-3.5">
                          Total
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {selectedOrderDetail.totalQuantity}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">
                          ${calculateItemsTotalCost(selectedOrderDetail.items)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedOrderDetail(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => exportSingleOrderPdf(selectedOrderDetail)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B2545] hover:bg-[#163A6C] rounded-lg transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>Download Member PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
