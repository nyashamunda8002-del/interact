import type { Timestamp } from 'firebase/firestore';

export type RegaliaProductId = 'hood' | 'sweater' | 'shirt' | 'westcoat';

export type RegaliaSize = 'L' | 'XL' | '2XL' | '3XL';

export type OrderStatus = 'Pending' | 'Confirmed' | 'Collected';

export interface RegaliaProduct {
  id: RegaliaProductId;
  name: string;
  price: number;
  category: string;
  material: string;
  description: string;
  imageUrl: string;
}

export interface CartItem {
  productId: RegaliaProductId;
  productName: string;
  size: RegaliaSize;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  firstName: string;
  surname: string;
  username: string;
  items: CartItem[];
  totalQuantity: number;
  status: OrderStatus;
  createdAt: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OrderSubmissionResult {
  orderId: string;
  firstName: string;
  surname: string;
  username: string;
  items: CartItem[];
  totalQuantity: number;
  submittedAtLabel: string;
}
