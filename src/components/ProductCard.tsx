import { useState } from 'react';
import { Check, Minus, Plus, Shirt, ShoppingCart } from 'lucide-react';
import { REGALIA_SIZES } from '../data/products';
import type { RegaliaProduct, RegaliaSize } from '../types/regalia';

interface ProductCardProps {
  product: RegaliaProduct;
  isMemberReady: boolean;
  onRequireDetails: () => void;
  onAddToCart: (product: RegaliaProduct, size: RegaliaSize, quantity: number) => void;
}

export function ProductCard({
  product,
  isMemberReady,
  onRequireDetails,
  onAddToCart,
}: ProductCardProps) {
  const [selectedSize, setSelectedSize] = useState<RegaliaSize>('L');
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  const handleAdd = () => {
    if (!isMemberReady) {
      onRequireDetails();
      return;
    }
    onAddToCart(product, selectedSize, quantity);
    setQuantity(1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5">
      <div className="aspect-[16/10] bg-[#F8FAFC] relative overflow-hidden border-b border-slate-100 p-2">
        {!imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain transition-transform duration-300 hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0B2545] to-[#1E3A5F] text-white p-4 text-center rounded-lg">
            <Shirt className="w-8 h-8 mb-1.5 opacity-80" />
            <span className="text-sm font-semibold">{product.name}</span>
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-bold text-[#0F172A]">{product.name}</h3>
          <span className="text-base font-extrabold text-[#0B2545] tabular-nums font-mono shrink-0">
            ${product.price}
          </span>
        </div>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed flex-1">
          {product.description}
        </p>

        {/* Size Buttons: L, XL, 2XL, 3XL */}
        <div
          className="grid grid-cols-4 gap-1.5 mt-3.5"
          role="radiogroup"
          aria-label={`${product.name} size`}
        >
          {REGALIA_SIZES.map((size) => {
            const active = selectedSize === size;
            return (
              <button
                key={size}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedSize(size)}
                className={`min-h-[36px] rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B2545] text-white border border-[#0B2545]'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>

        {/* Quantity Stepper + Add to Cart */}
        <div className="mt-3 flex items-center gap-2">
          <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50 h-10 shrink-0">
            <button
              type="button"
              aria-label={`Decrease ${product.name} quantity`}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="w-7 h-full flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 rounded-l-lg cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="w-6 text-center text-xs font-semibold text-[#0F172A] tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              aria-label={`Increase ${product.name} quantity`}
              onClick={() => setQuantity((q) => Math.min(50, q + 1))}
              disabled={quantity >= 50}
              className="w-7 h-full flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 rounded-r-lg cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className={`flex-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              justAdded
                ? 'bg-[#16A34A] text-white'
                : 'bg-[#0B2545] hover:bg-[#163A6C] text-white'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
