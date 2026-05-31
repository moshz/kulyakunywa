export interface StockItem {
  id: string;
  tenantId: string;
  name: string;
  category: StockCategory;
  unit: StockUnit;
  currentStock: number;
  minStock: number;
  costPrice: number;
  price?: number;
  sku?: string;
  supplierId?: string;
  isActive: boolean;
  image?: string;
  description?: string;
  abv?: number;
  popular?: boolean;
  availableForSale?: boolean;
  menuCategory?: string;
  drinkId?: string;
  createdAt: string;
  updatedAt: string;
}

export type StockCategory =
  | "spirits"
  | "wine"
  | "beer"
  | "soft_drinks"
  | "juices"
  | "mixers"
  | "syrups"
  | "garnishes"
  | "dairy"
  | "ice"
  | "coffee"
  | "tea"
  | "snacks"
  | "food"
  | "packaging"
  | "cleaning"
  | "other";

export type StockUnit =
  | "bottle"
  | "liter"
  | "ml"
  | "piece"
  | "kg"
  | "gram"
  | "case"
  | "box"
  | "can"
  | "pack";

export interface StockMovement {
  id: string;
  tenantId: string;
  stockItemId: string;
  type: "purchase_receipt" | "consumption" | "wastage" | "adjustment" | "transfer_in" | "transfer_out";
  quantity: number;
  unitCost: number;
  reference?: string;
  note?: string;
  createdAt: string;
  createdBy?: string;
}

export interface DrinkRecipe {
  id: string;
  tenantId: string;
  drinkId: string;
  stockItemId: string;
  quantity: number;
  wastePercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  tenantId: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  paymentTerms?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrder {
  id: string;
  tenantId: string;
  supplierId: string;
  status: "draft" | "sent" | "received" | "cancelled";
  items: PurchaseOrderItem[];
  total: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrderItem {
  stockItemId: string;
  name: string;
  quantity: number;
  unitCost: number;
  total: number;
}

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
}

export const CURRENCIES: Record<string, CurrencyConfig> = {
  US: { code: "USD", symbol: "$", name: "US Dollar" },
  GB: { code: "GBP", symbol: "£", name: "British Pound" },
  EU: { code: "EUR", symbol: "€", name: "Euro" },
  KE: { code: "KES", symbol: "KSh", name: "Kenyan Shilling" },
  NG: { code: "NGN", symbol: "₦", name: "Nigerian Naira" },
  ZA: { code: "ZAR", symbol: "R", name: "South African Rand" },
  GH: { code: "GHS", symbol: "GH₵", name: "Ghanaian Cedi" },
  TZ: { code: "TZS", symbol: "TSh", name: "Tanzanian Shilling" },
  UG: { code: "UGX", symbol: "USh", name: "Ugandan Shilling" },
  IN: { code: "INR", symbol: "₹", name: "Indian Rupee" },
  AE: { code: "AED", symbol: "د.إ", name: "UAE Dirham" },
  CN: { code: "CNY", symbol: "¥", name: "Chinese Yuan" },
  JP: { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  BR: { code: "BRL", symbol: "R$", name: "Brazilian Real" },
  CA: { code: "CAD", symbol: "CA$", name: "Canadian Dollar" },
  AU: { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  RW: { code: "RWF", symbol: "FRw", name: "Rwandan Franc" },
  ET: { code: "ETB", symbol: "Br", name: "Ethiopian Birr" },
};

export const STOCK_CATEGORIES: { value: StockCategory; label: string }[] = [
  { value: "spirits", label: "Spirits" },
  { value: "wine", label: "Wine" },
  { value: "beer", label: "Beer" },
  { value: "soft_drinks", label: "Soft Drinks" },
  { value: "juices", label: "Juices" },
  { value: "mixers", label: "Mixers" },
  { value: "syrups", label: "Syrups" },
  { value: "garnishes", label: "Garnishes" },
  { value: "dairy", label: "Dairy" },
  { value: "ice", label: "Ice" },
  { value: "coffee", label: "Coffee" },
  { value: "tea", label: "Tea" },
  { value: "snacks", label: "Snacks" },
  { value: "food", label: "Food" },
  { value: "packaging", label: "Packaging" },
  { value: "cleaning", label: "Cleaning" },
  { value: "other", label: "Other" },
];

export const STOCK_UNITS: { value: StockUnit; label: string }[] = [
  { value: "bottle", label: "Bottle" },
  { value: "liter", label: "Liter" },
  { value: "ml", label: "Milliliter" },
  { value: "piece", label: "Piece" },
  { value: "kg", label: "Kilogram" },
  { value: "gram", label: "Gram" },
  { value: "case", label: "Case" },
  { value: "box", label: "Box" },
  { value: "can", label: "Can" },
  { value: "pack", label: "Pack" },
];
