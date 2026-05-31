export type TableStatus = "available" | "occupied" | "reserved" | "cleaning";
export type RoomStatus = "available" | "occupied" | "reserved" | "maintenance" | "out_of_order" | "cleaning";

export interface BarTable {
  id: string;
  tenantId: string;
  branchId?: string;
  number: number;
  label?: string;
  seats: number;
  status: TableStatus;
  zone: string;
  x: number; // floor plan position %  (center)
  y: number;
  width?: number; // % of canvas width (defaults applied at render)
  height?: number; // % of canvas height
  rotation?: number; // degrees
  shape: "round" | "square";
  activeTabId?: string;
}

export interface HotelRoom {
  id: string;
  tenantId: string;
  branchId?: string;
  number: string; // Room numbers can be alphanumeric (e.g., "101A", "Presidential Suite")
  name?: string; // Optional room name/label
  type: string; // Room type (e.g., "Standard", "Deluxe", "Suite", "Presidential")
  status: RoomStatus;
  floor: number;
  capacity: number; // Maximum occupancy
  amenities?: string[]; // Room amenities (e.g., ["WiFi", "AC", "TV", "Minibar"])
  pricePerNight?: number; // Optional room rate
  description?: string;
  activeTabId?: string;
}

export type DrinkCategory =
  | "Cocktails"
  | "Beer"
  | "Wine"
  | "Spirits"
  | "Mocktails"
  | "Soft Drinks"
  | "Snacks";

export interface Drink {
  id: string;
  name: string;
  category: DrinkCategory;
  price: number;
  costPrice?: number;
  description: string;
  image: string;
  abv?: number;
  available: boolean;
  popular?: boolean;
  prepTime?: number;
  photoUrl?: string;
  ingredients?: string;
  allergens?: string[];
  /** Stock tracking */
  unit?: string;
  currentStock?: number;
  minStock?: number;
  sku?: string;
}

export type OrderStatus = "new" | "preparing" | "served" | "cancelled";

export interface OrderItem {
  drinkId: string;
  name: string;
  price: number;
  /** Cost per unit at time of sale (optional snapshot from menu). */
  unitCost?: number;
  quantity: number;
  notes?: string;
  category?: string;
}

export interface Order {
  id: string;
  tabId: string;
  tableId?: string;
  tableNumber?: number;
  roomId?: string;
  roomNumber?: string;
  items: OrderItem[];
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  total: number;
  customerName?: string;
  servedBy?: string;
}

export type ServiceRequestType = "waiter" | "bill" | "water";
export interface ServiceRequest {
  id: string;
  tabId: string;
  tableId: string;
  tableNumber: number;
  type: ServiceRequestType;
  createdAt: string;
  resolved: boolean;
  /** Optional note from the customer (e.g. split-bill instructions). */
  note?: string;
  /** Acknowledged but not yet resolved — staff has seen it and is on the way. */
  acknowledgedAt?: string;
  /** If this request added a chargeable line to the tab (e.g. a bottle of water). */
  chargedAmount?: number;
  /** For "bill" requests: structured split details so staff can print per-person bills. */
  split?: {
    mode: "equal" | "by-item";
    people: number;
    /** by-item: array indexed by person — list of {orderId, itemIdx, unitIndex, name, price} */
    assignments?: { orderId: string; itemIdx: number; unitIndex: number; name: string; price: number; person: number }[];
  };
}

// A "tab" is a session on a table — a customer's running bill from open to close.
// Multiple tabs can be open on a single table (shared seating).
export interface TableTab {
  id: string;
  tableId?: string;
  tableNumber?: number;
  roomId?: string;
  roomNumber?: string;
  openedAt: string;
  closedAt?: string;
  customerName?: string;
  partySize?: number;
  /** Per-table label e.g. "A", "B" — assigned in order of opening among current open tabs. */
  letter?: string;
  /** Last activity (new order or service request) — used for inactivity warning. */
  lastActivityAt?: string;
  /** Anonymous device-persistent guest ids — lets us identify returning customers across visits. */
  guestIds?: string[];
}

/** Anonymous customer record built from device-persistent guestId — used for returning-guest UX. */
export interface GuestRecord {
  id: string;
  firstSeen: string;
  lastSeen: string;
  visits: number;
  totalSpent: number;
}
