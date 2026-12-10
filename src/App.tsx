import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLogin } from './components/AdminLogin';
import { type MemberDetails } from './components/CartSidebar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingBadge } from './components/FloatingBadge';
import { MemberPortal } from './components/MemberPortal';
import { Navbar } from './components/Navbar';
import { auth, db, handleFirestoreError, OperationType, PRIMARY_ADMIN_EMAIL } from './firebase';
import type {
  CartItem,
  OrderSubmissionResult,
  RegaliaProduct,
  RegaliaSize,
} from './types/regalia';

type PortalView = 'member' | 'admin-login' | 'admin-dashboard';

function PortalShell() {
  const [view, setView] = useState<PortalView>('member');

  // Member details first, then cart & order state
  const [memberDetails, setMemberDetails] = useState<MemberDetails | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<OrderSubmissionResult | null>(null);

  // Admin auth state: in-memory server Bearer token + Firebase Auth
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isCheckingAdmin, setIsCheckingAdmin] = useState(false);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);

  const isAdminPortalUnlocked = adminToken !== null || isAuthorizedAdmin;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);

      if (!nextUser || !nextUser.emailVerified) {
        setIsAuthorizedAdmin(false);
        setIsCheckingAdmin(false);
        return;
      }

      if (nextUser.email === PRIMARY_ADMIN_EMAIL) {
        setIsAuthorizedAdmin(true);
        setIsCheckingAdmin(false);
        return;
      }

      setIsCheckingAdmin(true);
      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        setIsAuthorizedAdmin(adminSnap.exists());
      } catch {
        setIsAuthorizedAdmin(false);
      } finally {
        setIsCheckingAdmin(false);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (isAdminPortalUnlocked && view === 'admin-login') {
      setView('admin-dashboard');
    }
    if (!isAdminPortalUnlocked && view === 'admin-dashboard') {
      setView('admin-login');
    }
  }, [isAdminPortalUnlocked, view]);

  const handleAddToCart = (product: RegaliaProduct, size: RegaliaSize, quantity: number) => {
    if (!memberDetails) return;
    setLastOrder(null);
    setSubmitError(null);
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.productId === product.id && item.size === size
      );
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: Math.min(50, updated[existingIndex].quantity + quantity),
        };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          size,
          quantity,
        },
      ];
    });
  };

  const handleUpdateQuantity = (
    productId: CartItem['productId'],
    size: RegaliaSize,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId || item.size !== size) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: Math.min(50, nextQty) };
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const handleRemoveItem = (productId: CartItem['productId'], size: RegaliaSize) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.size === size))
    );
  };

  const handleSubmitOrder = async () => {
    if (!memberDetails || cart.length === 0) return;

    setSubmitError(null);
    setIsSubmitting(true);

    const totalQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);
    const orderRef = doc(collection(db, 'orders'));
    const path = `orders/${orderRef.id}`;

    try {
      await setDoc(orderRef, {
        firstName: memberDetails.firstName,
        surname: memberDetails.surname,
        username: memberDetails.username,
        items: cart.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          size: item.size,
          quantity: item.quantity,
        })),
        totalQuantity,
        status: 'Pending',
        createdAt: serverTimestamp(),
      });

      setLastOrder({
        orderId: orderRef.id,
        firstName: memberDetails.firstName,
        surname: memberDetails.surname,
        username: memberDetails.username,
        items: [...cart],
        totalQuantity,
        submittedAtLabel: new Date().toLocaleString(),
      });
      setCart([]);
      setMemberDetails(null);
    } catch (error) {
      setSubmitError('Could not save your order. Please check your entries and try again.');
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJumpToCart = () => {
    if (view !== 'member') {
      setView('member');
      window.setTimeout(() => {
        document.getElementById('order-cart')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById('order-cart')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA]">
      <Navbar
        view={view}
        cartCount={cartCount}
        isAdminAuthenticated={isAdminPortalUnlocked}
        onNavigate={(nextView) => setView(nextView)}
        onJumpToCart={handleJumpToCart}
      />

      {view === 'member' && (
        <MemberPortal
          cart={cart}
          memberDetails={memberDetails}
          isSubmitting={isSubmitting}
          submitError={submitError}
          lastOrder={lastOrder}
          onSaveMemberDetails={(details) => {
            setLastOrder(null);
            setMemberDetails(details);
          }}
          onClearMemberDetails={() => {
            setMemberDetails(null);
            document.getElementById('member-details')?.scrollIntoView({ behavior: 'smooth' });
          }}
          onAddToCart={handleAddToCart}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onSubmitOrder={handleSubmitOrder}
          onResetConfirmation={() => {
            setLastOrder(null);
            document.getElementById('member-details')?.scrollIntoView({ behavior: 'smooth' });
          }}
          onOpenAdmin={() => setView(isAdminPortalUnlocked ? 'admin-dashboard' : 'admin-login')}
        />
      )}

      {view === 'admin-login' && (
        <AdminLogin
          onPasscodeAuthenticated={(token) => setAdminToken(token)}
          onBackToStore={() => setView('member')}
        />
      )}

      {view === 'admin-dashboard' && isAdminPortalUnlocked && (
        <AdminDashboard
          user={user}
          isAuthorizedAdmin={isAuthorizedAdmin}
          isCheckingAdmin={isCheckingAdmin}
          onBackToStore={() => setView('member')}
          onLogout={async () => {
            setAdminToken(null);
            await signOut(auth);
            setView('member');
          }}
        />
      )}

      <FloatingBadge />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalShell />
    </ErrorBoundary>
  );
}
