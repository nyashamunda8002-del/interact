import type { RegaliaProduct, RegaliaSize } from '../types/regalia';

export const REGALIA_SIZES: RegaliaSize[] = ['L', 'XL', '2XL', '3XL'];

export const REGALIA_PRODUCTS: RegaliaProduct[] = [
  {
    id: 'hood',
    name: 'Club Hood',
    price: 20,
    category: 'Fleece Outerwear',
    material: 'Black & Gold Print',
    description: 'Stay warm. Show your pride.',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-10_at_23.01.17_76f10a9c.jpeg',
  },
  {
    id: 'sweater',
    name: 'Club Sweater',
    price: 15,
    category: 'Crewneck Knit',
    material: 'White & Black Print',
    description: 'Keep the Interact spirit alive.',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-10_at_23.01.17__1__3426698c.jpeg',
  },
  {
    id: 'shirt',
    name: 'Club Shirt',
    price: 10,
    category: 'Club T-Shirt',
    material: 'White & Black Trim',
    description: 'Smart. Professional. Interact.',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-10_at_23.01.18_ede4be5e.jpeg',
  },
  {
    id: 'westcoat',
    name: 'Club Westcoat',
    price: 15,
    category: 'Utility Vest',
    material: 'Black Zip Multi-Pocket',
    description: 'Stand out with class.',
    imageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-10_at_23.01.16_666d1bd3.jpeg',
  },
];

export const PRODUCT_PRICE_MAP: Record<RegaliaProduct['id'], number> = {
  hood: 20,
  sweater: 15,
  shirt: 10,
  westcoat: 15,
};

export function getProductPrice(productId: RegaliaProduct['id']): number {
  return PRODUCT_PRICE_MAP[productId] ?? 0;
}

export function calculateItemsTotalCost(
  items: Array<{ productId: RegaliaProduct['id']; quantity: number }>
): number {
  return items.reduce((sum, item) => sum + getProductPrice(item.productId) * item.quantity, 0);
}

export const SIZE_GUIDE_ROWS: Array<{
  size: RegaliaSize;
  chestInches: string;
  chestCm: string;
  lengthInches: string;
  fitNote: string;
}> = [
  { size: 'L', chestInches: '42–44"', chestCm: '107–112 cm', lengthInches: '28.5"', fitNote: 'Standard regular fit' },
  { size: 'XL', chestInches: '45–47"', chestCm: '114–119 cm', lengthInches: '29.5"', fitNote: 'Relaxed shoulder cut' },
  { size: '2XL', chestInches: '48–50"', chestCm: '122–127 cm', lengthInches: '30.5"', fitNote: 'Generous torso room' },
  { size: '3XL', chestInches: '51–53"', chestCm: '130–135 cm', lengthInches: '31.5"', fitNote: 'Extended comfortable fit' },
];
