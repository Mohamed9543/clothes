import type { AvatarConfig } from '@libas/shared';
import type { Governorate } from '@libas/shared';

export { Governorate, ALL_GOVERNORATES } from '@libas/shared';

export interface LocalizedText {
  ar: string;
  tn: string;
  fr: string;
  en: string;
}

export type ProductAudience = 'men' | 'women' | 'kids';
export type ProductType =
  | 'pull'
  | 'pantalon'
  | 'chemise'
  | 'robe'
  | 'veste'
  | 'chaussure'
  | 'accessoire';

export interface ProductVariant {
  sku: string;
  size: string;
  color: string;
  stock: number;
  priceOverride: number | null;
}

export interface Product {
  _id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  compareAtPrice: number | null;
  saleEndsAt: string | null;
  audience: ProductAudience;
  type: ProductType;
  variants: ProductVariant[];
  images: string[];
  isActive: boolean;
  tryOnEnabled: boolean;
  modelUrl: string | null;
}

export interface AdminProduct extends Product {
  totalStock: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
  isOnSale: boolean;
}

// Shape returned by the public GET /products and GET /products/:slug
// endpoints — includes availability flags but never the exact stock count.
export interface PublicProduct extends Product {
  isLowStock: boolean;
  isOutOfStock: boolean;
  isOnSale: boolean;
}

export type ProductSort = 'newest' | 'price_asc' | 'price_desc';

export interface ImportSummary {
  created: number;
  updated: number;
  errors: { row: number; message: string }[];
}

export type StockMovementReason = 'order' | 'restock' | 'correction' | 'damage';

export interface StockMovement {
  _id: string;
  productId: string;
  size: string;
  color: string;
  quantityChange: number;
  reason: StockMovementReason;
  orderId: string | null;
  note: string;
  createdAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Review {
  _id: string;
  productId: string;
  userId: string;
  authorName: string;
  authorAvatar?: AvatarConfig | null;
  rating: number;
  comment: string;
  fit: ReviewFit | null;
  photos: string[];
  reportCount: number;
  isHidden: boolean;
  createdAt: string;
}

export interface ReviewWithProduct extends Review {
  productName: LocalizedText;
  productSlug: string;
}

export interface ProductReviewsResult {
  reviews: Review[];
  avgRating: number;
  count: number;
}

export interface LookProductSummary {
  _id: string;
  slug: string;
  name: LocalizedText;
  image: string | null;
}

export interface Look {
  _id: string;
  userId: string;
  authorName: string;
  authorAvatar?: AvatarConfig | null;
  images: string[];
  caption: string | null;
  productIds: string[];
  products: LookProductSummary[];
  likeCount: number;
  reportCount: number;
  isHidden: boolean;
  createdAt: string;
}

export interface AdminUser {
  _id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'customer' | 'admin';
  preferredLanguage: string;
  isBlocked: boolean;
  loyaltyPoints: number;
  createdAt: string;
}

export interface SalesPoint {
  label: string;
  revenue: number;
}

export type StatsPeriod = 'day' | 'week' | 'month' | 'year';

export interface PopularVariantEntry {
  value: string;
  quantity: number;
}

export interface ReturnsStats {
  requestedCount: number;
  completedCount: number;
  refundedAmount: number;
}

export interface ReviewStats {
  count: number;
  avgRating: number;
}

export interface TopProduct {
  productId: string;
  name: LocalizedText;
  quantity: number;
  revenue: number;
}

export interface CategorySales {
  type: ProductType;
  quantity: number;
  revenue: number;
}

export interface AudienceSales {
  audience: ProductAudience;
  quantity: number;
  revenue: number;
}

export interface LanguageDistributionEntry {
  language: string;
  count: number;
}

export interface ChatbotConversion {
  totalRecommendations: number;
  converted: number;
  rate: number;
}

export interface Outfit {
  _id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText;
  coverImage: string;
  productIds: string[];
  isActive: boolean;
  isFeatured: boolean;
  bundleDiscountPercent: number | null;
  createdAt: string;
}

export interface OutfitWithProducts extends Outfit {
  products: Product[];
  totalPrice: number;
  bundlePrice: number | null;
}

export interface BulkAddResult {
  cart: Cart;
  skippedProductIds: string[];
}

export interface DashboardStats {
  totalRevenue: number;
  totalOrders: number;
  revenueByMonth: SalesPoint[];
  topProducts: TopProduct[];
  topCategories: CategorySales[];
  salesByAudience: AudienceSales[];
  languageDistribution: LanguageDistributionEntry[];
  chatbotConversion: ChatbotConversion;
  popularSizes: PopularVariantEntry[];
  popularColors: PopularVariantEntry[];
  returnsStats: ReturnsStats;
  reviewStats: ReviewStats;
  outfitsCount: number;
  tryOnUsageCount: number;
}

export interface AuditLogEntry {
  _id: string;
  adminUserId: string;
  adminName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string | null;
  createdAt: string;
}

export type Gender = 'male' | 'female' | 'other';
export type FitPreference = 'slim' | 'regular' | 'oversized';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'customer' | 'admin';
  preferredLanguage: string;
  avatarUrl: string | null;
  avatarDisabled: boolean;
  heightCm: number | null;
  weightKg: number | null;
  gender: Gender | null;
  chestCm: number | null;
  waistCm: number | null;
  hipsCm: number | null;
  legLengthCm: number | null;
  usualSize: string | null;
  fitPreference: FitPreference | null;
  loyaltyPoints: number;
  avatarConfig: AvatarConfig | null;
  useAvatarAsProfilePicture: boolean;
}

export type SizeConfidence = 'high' | 'medium' | 'low' | 'none';

export interface SizeRecommendation {
  recommendedSize: string | null;
  confidence: SizeConfidence;
  message: string;
}

export type AvatarAssetType = 'body' | 'hair';

export interface AvatarAsset {
  _id: string;
  type: AvatarAssetType;
  name: string;
  modelUrl: string;
  thumbnailUrl: string | null;
  isActive: boolean;
}

export interface AdminAvatarUser {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl: string | null;
  avatarDisabled: boolean;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: LocalizedText;
  image: string | null;
  unitPrice: number;
  quantity: number;
  size: string;
  color: string;
  subtotal: number;
}

export interface Cart {
  items: CartItem[];
  savedForLater: CartItem[];
  total: number;
}

export interface Wishlist {
  _id: string;
  userId: string;
  name: string;
  productIds: string[];
  isDefault: boolean;
  createdAt: string;
}

export type DiscountType = 'percent' | 'fixed';

export interface Coupon {
  _id: string;
  code: string;
  discountType: DiscountType;
  value: number;
  isActive: boolean;
  expiresAt: string | null;
  minOrderAmount: number;
  createdAt: string;
}

export type ReviewFit = 'small' | 'true_to_size' | 'large';

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderStatusHistoryEntry {
  _id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedBy: string | null;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  name: LocalizedText;
  unitPrice: number;
  quantity: number;
  size: string;
  color: string;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  address: string;
  // Optional because pre-Phase-1 orders only have the legacy `city` field.
  governorate?: Governorate;
  delegation?: string;
  country: string;
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled';

export interface Order {
  _id: string;
  userId: string;
  items: OrderItem[];
  totalAmount: number;
  shippingFee: number;
  couponCode: string | null;
  discountAmount: number;
  status: OrderStatus;
  paymentMethod: 'cod' | 'card';
  paymentStatus: PaymentStatus;
  shippingAddress: ShippingAddress;
  createdAt: string;
}

export type DiscountSource = 'coupon' | 'points' | 'bundle';

export interface OrderQuote {
  itemsSubtotal: number;
  shippingFee: number;
  discountAmount: number;
  discountSource: DiscountSource | null;
  total: number;
}

export interface CreateOrderResult {
  order: Order;
  paymentRedirectUrl?: string;
}

export interface ChatToolProduct {
  id: string;
  slug: string;
  name: LocalizedText;
  price: number;
  audience: string;
  type: string;
  image: string | null;
}

export type ChatMessageRole = 'user' | 'assistant';

export interface ChatComposedOutfit {
  items: ChatToolProduct[];
  totalPrice: number;
  allInStock: boolean;
}

export interface ChatMessage {
  role: ChatMessageRole;
  content: string;
  createdAt: string;
}

export interface Conversation {
  _id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ConversationSummary {
  _id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatReply {
  message: string;
  products: ChatToolProduct[];
  outfit?: ChatComposedOutfit;
}

export type ReturnType = 'return' | 'exchange';
export type ReturnStatus =
  | 'requested'
  | 'accepted'
  | 'return_shipped'
  | 'received'
  | 'completed'
  | 'rejected';

export interface ReturnItem {
  productId: string;
  size: string;
  color: string;
  quantity: number;
  exchangeSize: string | null;
  exchangeColor: string | null;
}

export interface ReturnStatusEntry {
  status: ReturnStatus;
  changedAt: string;
  changedBy: string | null;
}

export interface ReturnRequest {
  _id: string;
  orderId: string;
  userId: string;
  type: ReturnType;
  items: ReturnItem[];
  reason: string;
  status: ReturnStatus;
  refundAmount: number | null;
  statusHistory: ReturnStatusEntry[];
  createdAt: string;
}

export type NotificationType = 'order_status' | 'return_status' | 'return_requested';

export interface AppNotification {
  _id: string;
  userId: string | null;
  type: NotificationType;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}
