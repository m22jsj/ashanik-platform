export type Role = "customer" | "owner" | "admin";
export type Status = "pending" | "approved" | "rejected";
export type OrderStatus = "pending" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "unpaid" | "paid" | "refunded";

export interface User { id: number; name: string; email: string; phone?: string | null; role: Role; is_active: boolean }
export interface District { id: number; name: string }
export interface Category { id: number; name: string; icon?: string | null; image?: string | null; is_active: boolean }
export interface Meta { page: number; pages: number; total: number; per_page: number }

export interface Project {
  id: number; name: string; description: string; image?: string | null; status: Status; review_note?: string | null;
  is_featured: boolean; district_id: number; district: string;
  category_id?: number | null; category?: string | null; currency: string; owner_id: number;
  owner?: { id: number; name: string; email: string };
  whatsapp?: string | null; instagram?: string | null; website?: string | null; address?: string | null;
  payment_methods?: string[]; bank_details?: string | null; shipping_scope?: "district" | "aden";
  shipping_fee?: number; free_shipping_over?: number | null;
  free_shipping?: boolean; free_over?: number | null; fast_shipping?: boolean; fast_hours?: number | null;
  fast_shipping_fee?: number | null; fast_shipping_hours?: number | null;
}
export interface Product {
  id: number; project_id: number; name: string; price: number; compare_at_price?: number | null; currency: string;
  image?: string | null; in_stock: boolean; is_active: boolean; stock?: number | null;
  category_id?: number | null; category?: string | null; rating_avg: number; rating_count: number; sales_count: number;
  description?: string | null; sku?: string | null; track_stock?: boolean; images?: { id: number; filename: string }[];
  project?: { id: number; name: string; whatsapp?: string | null; district: string; currency: string;
    free_shipping?: boolean; free_over?: number | null; fast_shipping?: boolean; fast_hours?: number | null };
}
export interface Comment { id: number; product_id: number; user_id: number; author: string; body: string; rating?: number | null; verified: boolean; created_at: string }
export type OfferTheme = "rose" | "plum" | "gold" | "teal" | "dark";
export interface Offer {
  id: number; text: string; title: string; subtitle?: string | null; badge_text?: string | null; image?: string | null;
  theme: OfferTheme; project_id?: number | null; product_id?: number | null; project?: string | null; product?: Product | null;
}
export interface HomeData {
  offers: Offer[]; categories: Category[]; deals: Product[]; trending: Product[]; brands: Product[];
  free_shipping: Product[]; fast_shipping: Product[]; newest: Product[];
}
export interface CartLine { id: number; quantity: number; available: boolean; product: Product }
export interface OrderItem { id: number; product_id?: number | null; name: string; image?: string | null; unit_price: number; quantity: number; line_total: number }
export interface Order {
  id: number; number: string; status: OrderStatus; payment_method: string; delivery_method?: "standard" | "express"; payment_status: PaymentStatus; currency: string;
  subtotal: number; discount: number; shipping_fee: number; total: number; coupon_code?: string | null; notes?: string | null;
  tracking_note?: string | null; created_at: string; items: OrderItem[]; commission?: number; net?: number;
  customer?: { id: number; name: string };
  project: { id: number; name: string; whatsapp?: string | null; bank_details?: string | null };
  ship: { name: string; phone: string; district: string; address: string };
}
export interface Coupon { id: number; code: string; kind: "percent" | "fixed"; value: number; min_order: number; max_uses?: number | null; used_count: number; expires_at?: string | null; is_active: boolean; project?: string; project_id?: number | null }
export interface Notice { id: number; title: string; body?: string | null; link?: string | null; is_read: boolean; created_at: string }
