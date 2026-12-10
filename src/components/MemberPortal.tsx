import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Edit3, Shirt, UserCheck } from 'lucide-react';
import { REGALIA_PRODUCTS, SIZE_GUIDE_ROWS } from '../data/products';
import { CartSidebar, type MemberDetails } from './CartSidebar';
import { InteractEmblem } from './Navbar';
import { ProductCard } from './ProductCard';
import type { CartItem, OrderSubmissionResult, RegaliaProduct, RegaliaSize } from '../types/regalia';

interface MemberPortalProps {
  cart: CartItem[];
  memberDetails: MemberDetails | null;
  isSubmitting: boolean;
  submitError: string | null;
  lastOrder: OrderSubmissionResult | null;
  onSaveMemberDetails: (details: MemberDetails) => void;
  onClearMemberDetails: () => void;
  onAddToCart: (product: RegaliaProduct, size: RegaliaSize, quantity: number) => void;
  onUpdateQuantity: (productId: CartItem['productId'], size: RegaliaSize, delta: number) => void;
  onRemoveItem: (productId: CartItem['productId'], size: RegaliaSize) => void;
  onSubmitOrder: () => Promise<void>;
  onResetConfirmation: () => void;
  onOpenAdmin: () => void;
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._@-]+$/;

export function MemberPortal({
  cart,
  memberDetails,
  isSubmitting,
  submitError,
  lastOrder,
  onSaveMemberDetails,
  onClearMemberDetails,
  onAddToCart,
  onUpdateQuantity,
  onRemoveItem,
  onSubmitOrder,
  onResetConfirmation,
  onOpenAdmin,
}: MemberPortalProps) {
  const [firstName, setFirstName] = useState(memberDetails?.firstName ?? '');
  const [surname, setSurname] = useState(memberDetails?.surname ?? '');
  const [username, setUsername] = useState(memberDetails?.username ?? '');
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [attentionPrompt, setAttentionPrompt] = useState<boolean>(false);

  const firstNameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (memberDetails) {
      setFirstName(memberDetails.firstName);
      setSurname(memberDetails.surname);
      setUsername(memberDetails.username);
      setDetailsError(null);
      setAttentionPrompt(false);
    }
  }, [memberDetails]);

  const handleDetailsSubmit = (e: FormEvent) => {
    e.preventDefault();
    setDetailsError(null);

    const cleanFirst = firstName.trim();
    const cleanSurname = surname.trim();
    const cleanUsername = username.trim();

    if (cleanFirst.length < 1 || cleanFirst.length > 80) {
      setDetailsError('Please enter your First Name (1–80 characters).');
      return;
    }
    if (cleanSurname.length < 1 || cleanSurname.length > 80) {
      setDetailsError('Please enter your Surname (1–80 characters).');
      return;
    }
    if (cleanUsername.length < 2 || cleanUsername.length > 60) {
      setDetailsError('Username must be between 2 and 60 characters.');
      return;
    }
    if (!USERNAME_PATTERN.test(cleanUsername)) {
      setDetailsError(
        'Username may only contain letters, numbers, dots, underscores, @, and hyphens (no spaces).'
      );
      return;
    }

    onSaveMemberDetails({
      firstName: cleanFirst,
      surname: cleanSurname,
      username: cleanUsername,
    });
  };

  const handleRequireDetails = () => {
    setAttentionPrompt(true);
    setDetailsError('Please enter and confirm your First Name, Surname, and Username first.');
    document.getElementById('member-details')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      firstNameInputRef.current?.focus();
    }, 250);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col">
      {/* Navy Hero Banner matching mockup */}
      <section className="bg-gradient-to-r from-[#071A34] via-[#0B2545] to-[#12396B] text-white border-b border-[#1A437A]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-9 lg:py-11 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h1
              className="font-extrabold tracking-tight leading-[1.1]"
              style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', textWrap: 'balance' }}
            >
              <span className="block text-white">Wear the</span>
              <span className="block text-[#38BDF8]">Interact Identity.</span>
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-200 leading-relaxed max-w-md">
              Explore our official club collection and place your regalia order.
            </p>
            <div className="mt-5">
              <a
                href="#member-details"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1D63DC] hover:bg-[#1E56BE] text-white text-sm font-semibold rounded-full transition-colors whitespace-nowrap"
              >
                <span>Start Your Order</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-6 pr-4">
            <InteractEmblem className="w-24 h-24" />
            <div className="text-right space-y-1">
              <p className="text-xl font-bold tracking-wide text-white/95">Service</p>
              <p className="text-xl font-bold tracking-wide text-sky-300">Above</p>
              <p className="text-xl font-bold tracking-wide text-white/95">Self</p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-7">
        {/* STEP 1: Enter Member Details First */}
        <section id="member-details" aria-labelledby="member-details-heading">
          {memberDetails ? (
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#16A34A] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    Ordering as {memberDetails.firstName} {memberDetails.surname}{' '}
                    <span className="font-mono text-xs font-medium text-slate-500 ml-1">
                      @{memberDetails.username.replace(/^@/, '')}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Step 1 complete — select your regalia sizes below and submit your order in the cart.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClearMemberDetails}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B2545] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Member Details</span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleDetailsSubmit}
              className={`bg-white rounded-xl p-5 sm:p-6 border transition-colors ${
                attentionPrompt ? 'border-[#1D63DC] ring-2 ring-[#1D63DC]/20' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0B2545] text-white flex items-center justify-center shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 id="member-details-heading" className="text-base font-bold text-[#0F172A]">
                      Step 1: Enter Your Member Details
                    </h2>
                    <p className="text-xs text-slate-500">
                      Enter your First Name, Surname, and Username first before selecting regalia and submitting your order.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
                <div className="lg:col-span-3">
                  <label
                    htmlFor="member-first-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    First Name
                  </label>
                  <input
                    ref={firstNameInputRef}
                    id="member-first-name"
                    type="text"
                    required
                    maxLength={80}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="e.g. John"
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B2545] focus:ring-1 focus:ring-[#0B2545]"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label
                    htmlFor="member-surname"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Surname
                  </label>
                  <input
                    id="member-surname"
                    type="text"
                    required
                    maxLength={80}
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    placeholder="e.g. Moyo"
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B2545] focus:ring-1 focus:ring-[#0B2545]"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label
                    htmlFor="member-username"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Username
                  </label>
                  <input
                    id="member-username"
                    type="text"
                    required
                    maxLength={60}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. jmoyo_interact"
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0B2545] focus:ring-1 focus:ring-[#0B2545]"
                  />
                </div>

                <div className="lg:col-span-3">
                  <button
                    type="submit"
                    className="w-full h-10 px-4 bg-[#1D63DC] hover:bg-[#1E56BE] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Confirm &amp; Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {detailsError && (
                <div
                  role="alert"
                  className="mt-3 flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{detailsError}</span>
                </div>
              )}
            </form>
          )}
        </section>

        {/* STEP 2: Available Regalia (4-column grid) + Your Cart on the right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-9 space-y-8">
            <section id="catalog" aria-labelledby="catalog-heading">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Shirt className="w-5 h-5 text-[#0B2545]" />
                  <h2 id="catalog-heading" className="text-lg font-bold text-[#0F172A]">
                    Available Regalia
                  </h2>
                </div>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  4 official items · Sizes L–3XL
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {REGALIA_PRODUCTS.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isMemberReady={memberDetails !== null}
                    onRequireDetails={handleRequireDetails}
                    onAddToCart={onAddToCart}
                  />
                ))}
              </div>
            </section>

            {/* Size Reference */}
            <section
              id="size-guide"
              aria-labelledby="size-guide-heading"
              className="bg-white border border-slate-200 rounded-xl p-6"
            >
              <div className="mb-3">
                <h2 id="size-guide-heading" className="text-base font-bold text-[#0F172A]">
                  Size Reference Guide
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Measurements for sizes L, XL, 2XL, and 3XL across all Interact Club regalia.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-4">Size</th>
                      <th className="py-2.5 pr-4">Chest (Inches)</th>
                      <th className="py-2.5 pr-4">Chest (cm)</th>
                      <th className="py-2.5 pr-4">Length</th>
                      <th className="py-2.5">Fit Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {SIZE_GUIDE_ROWS.map((row) => (
                      <tr key={row.size} className="hover:bg-slate-50/60">
                        <td className="py-2.5 pr-4 font-semibold text-[#0B2545] tabular-nums">
                          {row.size}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-700 tabular-nums font-mono text-xs">
                          {row.chestInches}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-700 tabular-nums font-mono text-xs">
                          {row.chestCm}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-700 tabular-nums font-mono text-xs">
                          {row.lengthInches}
                        </td>
                        <td className="py-2.5 text-slate-600 text-xs">{row.fitNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="lg:col-span-3">
            <CartSidebar
              cart={cart}
              memberDetails={memberDetails}
              isSubmitting={isSubmitting}
              submitError={submitError}
              lastOrder={lastOrder}
              onUpdateQuantity={onUpdateQuantity}
              onRemoveItem={onRemoveItem}
              onSubmitOrder={onSubmitOrder}
              onEditDetails={onClearMemberDetails}
              onResetConfirmation={onResetConfirmation}
            />
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>Interact Club Regalia Portal · Service Above Self</span>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="font-semibold text-[#0B2545] hover:underline underline-offset-4 cursor-pointer"
          >
            Executive Dashboard Login
          </button>
        </div>
      </footer>
    </div>
  );
}
