import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  calculateItemsTotalCost,
  getProductPrice,
  REGALIA_PRODUCTS,
} from '../data/products';
import type { CartItem, OrderSubmissionResult, RegaliaSize } from '../types/regalia';

export interface MemberDetails {
  firstName: string;
  surname: string;
  username: string;
}

interface CartSidebarProps {
  cart: CartItem[];
  memberDetails: MemberDetails | null;
  isSubmitting: boolean;
  submitError: string | null;
  lastOrder: OrderSubmissionResult | null;
  onUpdateQuantity: (productId: CartItem['productId'], size: RegaliaSize, delta: number) => void;
  onRemoveItem: (productId: CartItem['productId'], size: RegaliaSize) => void;
  onSubmitOrder: () => Promise<void>;
  onEditDetails: () => void;
  onResetConfirmation: () => void;
}

export function CartSidebar({
  cart,
  memberDetails,
  isSubmitting,
  submitError,
  lastOrder,
  onUpdateQuantity,
  onRemoveItem,
  onSubmitOrder,
  onEditDetails,
  onResetConfirmation,
}: CartSidebarProps) {
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalCost = calculateItemsTotalCost(cart);

  const getProductImage = (productId: CartItem['productId']) =>
    REGALIA_PRODUCTS.find((p) => p.id === productId)?.imageUrl || '';

  if (lastOrder) {
    const orderCost = calculateItemsTotalCost(lastOrder.items);
    return (
      <aside
        id="order-cart"
        className="bg-white border border-slate-200 rounded-xl p-5 lg:sticky lg:top-24"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 text-[#16A34A] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Order Submitted</h2>
            <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
              Ref #{lastOrder.orderId.slice(0, 10).toUpperCase()}
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-600 mt-4 leading-relaxed">
          Thank you,{' '}
          <span className="font-semibold text-[#0F172A]">
            {lastOrder.firstName} {lastOrder.surname}
          </span>{' '}
          (<span className="font-mono text-xs">@{lastOrder.username.replace(/^@/, '')}</span>). Your
          Interact Club regalia order is saved.
        </p>

        <div className="mt-4 pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
            <span>Submitted Regalia</span>
            <span className="tabular-nums">{lastOrder.totalQuantity} items</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {lastOrder.items.map((item) => {
              const lineTotal = getProductPrice(item.productId) * item.quantity;
              return (
                <li
                  key={`${item.productId}-${item.size}`}
                  className="py-2 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#0F172A]">{item.productName}</span>
                    <span className="text-slate-400 mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-600">
                      {item.size} x{item.quantity}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[#0B2545] tabular-nums">
                    ${lineTotal}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between text-sm">
            <span className="font-semibold text-slate-700">Order Total</span>
            <span className="font-mono font-extrabold text-[#0B2545] tabular-nums">
              ${orderCost}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onResetConfirmation}
          className="mt-5 w-full min-h-[42px] px-4 py-2.5 bg-[#0B2545] hover:bg-[#163A6C] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
        >
          Start New Order
        </button>
      </aside>
    );
  }

  return (
    <aside
      id="order-cart"
      className="bg-white border border-slate-200 rounded-xl p-5 lg:sticky lg:top-24"
    >
      <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 text-[#0B2545]" />
          <h2 className="text-base font-bold text-[#0F172A]">Your Cart</h2>
        </div>
        <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-[#1D63DC] text-white text-xs font-bold tabular-nums">
          {totalItems}
        </span>
      </div>

      {/* Member Verification Strip */}
      {memberDetails ? (
        <div className="mt-3.5 px-3 py-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B2545]">
              <UserCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
              <span className="truncate">
                {memberDetails.firstName} {memberDetails.surname}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-500 truncate">
              @{memberDetails.username.replace(/^@/, '')}
            </p>
          </div>
          <button
            type="button"
            onClick={onEditDetails}
            className="text-xs font-semibold text-[#1D63DC] hover:underline shrink-0 cursor-pointer"
          >
            Edit
          </button>
        </div>
      ) : (
        <div className="mt-3.5 px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          Enter your member details above first before adding regalia items.
        </div>
      )}

      {/* Cart Line Items */}
      <div className="mt-4">
        {cart.length === 0 ? (
          <div className="py-8 px-4 rounded-lg bg-[#F8FAFC] border border-dashed border-slate-200 text-center">
            <p className="text-sm font-medium text-slate-600">Your cart is empty</p>
            <p className="text-xs text-slate-500 mt-1">
              {memberDetails
                ? 'Select a size and click Add to Cart on any regalia item.'
                : 'Complete Step 1 (Member Details) above to start adding items.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto pr-1">
            {cart.map((item) => {
              const unitPrice = getProductPrice(item.productId);
              const lineTotal = unitPrice * item.quantity;
              return (
                <li key={`${item.productId}-${item.size}`} className="py-3 flex items-center gap-2.5">
                  <img
                    src={getProductImage(item.productId)}
                    alt={item.productName}
                    referrerPolicy="no-referrer"
                    className="w-12 h-10 rounded-lg object-contain bg-white p-0.5 border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#0F172A] truncate">{item.productName}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Size {item.size} · <span className="font-mono font-semibold text-[#0B2545]">${lineTotal}</span>
                    </p>
                  </div>

                  <div className="inline-flex items-center border border-slate-200 rounded-md bg-white h-8 shrink-0">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.productName} size ${item.size}`}
                      onClick={() => onUpdateQuantity(item.productId, item.size, -1)}
                      className="w-6 h-full flex items-center justify-center text-slate-600 hover:bg-slate-50 rounded-l-md cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-semibold text-[#0F172A] tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.productName} size ${item.size}`}
                      onClick={() => onUpdateQuantity(item.productId, item.size, 1)}
                      className="w-6 h-full flex items-center justify-center text-slate-600 hover:bg-slate-50 rounded-r-md cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={`Remove ${item.productName} size ${item.size}`}
                    onClick={() => onRemoveItem(item.productId, item.size)}
                    className="p-1.5 text-red-500 hover:text-red-700 rounded-md transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {submitError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-slate-200 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>Total Items</span>
          <span className="font-semibold text-[#0F172A] tabular-nums">{totalItems}</span>
        </div>
        <div className="flex items-center justify-between text-sm pb-1">
          <span className="font-semibold text-slate-700">Total Amount</span>
          <span className="font-mono text-base font-extrabold text-[#0B2545] tabular-nums">
            ${totalCost}
          </span>
        </div>

        <button
          type="button"
          onClick={onSubmitOrder}
          disabled={isSubmitting || cart.length === 0 || !memberDetails}
          className="w-full min-h-[44px] px-4 py-2.5 bg-[#0B2545] hover:bg-[#163A6C] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Submitting Order...</span>
            </>
          ) : (
            <>
              <span>Submit Order</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
