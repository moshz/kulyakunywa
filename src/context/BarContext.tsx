import { createContext, useContext, useEffect, useMemo, useState, useCallback, ReactNode, useRef } from "react";
import { ServiceRequestsService } from "@/services/service-requests";
import { OrdersService } from "@/services/orders";
import { TablesService } from "@/services/tables";
import { TabsService } from "@/services/tabs";
import { DrinksService } from "@/services/drinks";
import {
  BarTable,
  Drink,
  Order,
  OrderItem,
  OrderStatus,
  ServiceRequest,
  TableTab,
  TableStatus,
} from "@/types/bar";
import { CURRENCIES, CurrencyConfig } from "@/types/inventory";
import { useVisibleInterval } from "@/hooks/use-visible-interval";
import { useTenant } from "./TenantContext";
import { useSync } from "./SyncContext";
import { syncManager } from "@/lib/sync-manager";
import { isSocketNormalClose } from "@/utils/supabase";
import type { VenueProfile } from "@/lib/print-thermal";
import { VenueProfilesService } from "@/services/venue-profiles";
import { defaultVenueProfile } from "@/lib/venue-profile-mapper";
import { computeOrderPoints, LoyaltyCustomer, LoyaltyLedgerEntry } from "@/lib/loyalty";
import { getLoyaltyPhone } from "@/lib/loyalty-phone";
import { 
  TenantLoyaltyCustomer, 
  TenantLoyaltyLedgerEntry,
  getOrCreateTenantLoyaltyCustomer,
  awardTenantLoyaltyPoints,
  redeemTenantLoyaltyPoints,
  getTenantLoyaltyBalance,
  validateTenantLoyaltyOperation
} from "@/lib/tenant-loyalty";
import {
  useDbTables,
  useDbDrinks,
  useDbTabs,
  useDbOrders,
  useDbServiceRequests,
  useDbLoyaltyCustomers,
  useDbLoyaltyLedger,
  useDbVenueProfile,
  upsertDbTable,
  deleteDbTable,
  upsertDbDrink,
  deleteDbDrink,
  upsertDbTab,
  updateDbTab,
  upsertDbOrder,
  updateDbOrder,
  upsertDbServiceRequest,
  updateDbServiceRequest,
  upsertDbVenueProfile,
} from "@/db/hooks";
import { db } from "@/db";
import { enqueueMutation } from "@/db/mutation-queue";

interface BarContextType {
  // tables
  tables: BarTable[];
  addTable: (t: Omit<BarTable, "id">) => Promise<void>;
  updateTable: (id: string, t: Partial<BarTable>) => Promise<void>;
  setTableStatus: (id: string, status: TableStatus) => Promise<void>;
  removeTable: (id: string) => Promise<void>;

  // drinks
  drinks: Drink[];
  addDrink: (d: Omit<Drink, "id">) => Promise<void>;
  updateDrink: (id: string, d: Partial<Drink>) => Promise<void>;
  removeDrink: (id: string) => Promise<void>;

  // tabs (customer sessions). A table can have multiple open tabs (shared seating).
  tabs: TableTab[];
  openTab: (tableId: string, partySize?: number, customerName?: string, guestId?: string) => Promise<TableTab>;
  closeTab: (tabId: string) => Promise<void>;
  moveTab: (tabId: string, newTableId: string) => Promise<void>;
  mergeTabs: (sourceTabId: string, targetTabId: string) => Promise<void>;
  getOpenTabsForTable: (tableId: string) => TableTab[];
  getTabById: (tabId: string) => TableTab | undefined;
  isTableOccupied: (tableId: string) => boolean;
  /** Effective status taking open tabs into account (occupied if any open tab). */
  getEffectiveStatus: (tableId: string) => TableStatus;
  /** Find an open tab linked to this guestId (for returning customers across pages/scans). */
  findOpenTabForGuest: (guestId: string) => TableTab | undefined;
  /** Attach a guestId to a tab (e.g. when a customer joins an existing tab). */
  linkGuestToTab: (tabId: string, guestId: string) => Promise<void>;

  // orders
  orders: Order[];
  placeOrder: (tabId: string, items: OrderItem[], customerName?: string) => Promise<Order | null>;
  setOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  getOrdersForTab: (tabId: string) => Order[];
  getOrdersForTable: (tableId: string) => Order[];

  // service requests
  serviceRequests: ServiceRequest[];
  callService: (
    tabId: string,
    type: ServiceRequest["type"],
    note?: string,
    extra?: { chargeAmount?: number; chargeLabel?: string; split?: ServiceRequest["split"] }
  ) => Promise<void>;
  acknowledgeServiceRequest: (id: string) => void;
  resolveServiceRequest: (id: string) => void;

  // currency
  currency: CurrencyConfig;
  formatPrice: (n: number) => string;

  // venue meta
  venueName: string;
  setVenueName: (n: string) => void;
  venueProfile: VenueProfile;
  venueProfileLoading: boolean;
  updateVenueProfile: (patch: Partial<VenueProfile>) => Promise<void>;
  saveVenueProfile: () => Promise<void>;

  // loyalty (tenant-isolated)
  loyaltyCustomers: TenantLoyaltyCustomer[];
  loyaltyLedger: TenantLoyaltyLedgerEntry[];
  /** Get-or-create a loyalty customer for an anonymous guest id within current tenant. */
  upsertLoyaltyCustomer: (guestId: string, patch?: Partial<TenantLoyaltyCustomer>) => Promise<TenantLoyaltyCustomer>;
  /** Manually award/deduct points (e.g. signup bonus, redemption) within current tenant. */
  recordLoyaltyEntry: (entry: Omit<TenantLoyaltyLedgerEntry, "id" | "createdAt" | "tenantId">) => Promise<void>;
  /** Get loyalty balance for customer within current tenant. */
  getLoyaltyBalance: (customerId: string) => number;
  /** Redeem points for customer within current tenant. */
  redeemLoyaltyPoints: (customerId: string, points: number, rewardId?: string, cashValue?: number) => Promise<boolean>;
}

const BarContext = createContext<BarContextType | null>(null);

// ---------- Seed data ----------
const seedTables: BarTable[] = [
  { tenantId: "", id: "t1", number: 1, seats: 2, status: "available", zone: "Indoor", x: 12, y: 18, shape: "round" },
  { tenantId: "", id: "t2", number: 2, seats: 4, status: "available", zone: "Indoor", x: 32, y: 22, shape: "square" },
  { tenantId: "", id: "t3", number: 3, seats: 4, status: "available", zone: "Indoor", x: 55, y: 20, shape: "square" },
  { tenantId: "", id: "t4", number: 4, seats: 6, status: "reserved", zone: "Indoor", x: 78, y: 25, shape: "round" },
  { tenantId: "", id: "t5", number: 5, seats: 2, status: "available", zone: "Bar", x: 14, y: 55, shape: "round" },
  { tenantId: "", id: "t6", number: 6, seats: 2, status: "available", zone: "Bar", x: 30, y: 58, shape: "round" },
  { tenantId: "", id: "t7", number: 7, seats: 4, status: "cleaning", zone: "Outdoor", x: 56, y: 60, shape: "square" },
  { tenantId: "", id: "t8", number: 8, seats: 8, status: "available", zone: "VIP", x: 80, y: 62, shape: "round" },
  { tenantId: "", id: "t9", number: 9, seats: 4, status: "available", zone: "Outdoor", x: 22, y: 82, shape: "square" },
  { tenantId: "", id: "t10", number: 10, seats: 4, status: "available", zone: "Outdoor", x: 50, y: 84, shape: "square" },
  { tenantId: "", id: "t11", number: 11, seats: 6, status: "available", zone: "Outdoor", x: 76, y: 84, shape: "round" },
];

const seedDrinks: Drink[] = [
  { id: "d1", name: "Mojito", category: "Cocktails", price: 18000, description: "White rum, mint, lime, soda", image: "🍹", abv: 12, available: true, popular: true, prepTime: 4 },
  { id: "d2", name: "Margarita", category: "Cocktails", price: 20000, description: "Tequila, triple sec, fresh lime", image: "🍸", abv: 14, available: true, popular: true, prepTime: 5 },
  { id: "d3", name: "Old Fashioned", category: "Cocktails", price: 25000, description: "Bourbon, bitters, orange peel", image: "🥃", abv: 35, available: true, prepTime: 6 },
  { id: "d4", name: "Negroni", category: "Cocktails", price: 22000, description: "Gin, Campari, sweet vermouth", image: "🍷", abv: 24, available: true, prepTime: 3 },
  { id: "d5", name: "Nile Special", category: "Beer", price: 7000, description: "Local lager, 500ml", image: "🍺", abv: 5, available: true, popular: true, prepTime: 1 },
  { id: "d6", name: "Club Pilsner", category: "Beer", price: 7000, description: "Crisp Ugandan lager", image: "🍺", abv: 4.8, available: true, prepTime: 1 },
  { id: "d7", name: "Heineken", category: "Beer", price: 9000, description: "Premium import", image: "🍺", abv: 5, available: true, prepTime: 1 },
  { id: "d8", name: "Guinness", category: "Beer", price: 10000, description: "Stout, 500ml", image: "🍺", abv: 6, available: true, prepTime: 2 },
  { id: "d9", name: "House Red", category: "Wine", price: 15000, description: "Cabernet Sauvignon, glass", image: "🍷", abv: 13, available: true, prepTime: 1 },
  { id: "d10", name: "House White", category: "Wine", price: 15000, description: "Sauvignon Blanc, glass", image: "🥂", abv: 12, available: true, prepTime: 1 },
  { id: "d11", name: "Prosecco", category: "Wine", price: 18000, description: "Italian sparkling, glass", image: "🍾", abv: 11, available: true, prepTime: 1 },
  { id: "d12", name: "Uganda Waragi", category: "Spirits", price: 8000, description: "Single shot, premium gin", image: "🥃", abv: 40, available: true, popular: true, prepTime: 1 },
  { id: "d13", name: "Jameson", category: "Spirits", price: 14000, description: "Irish whiskey, single", image: "🥃", abv: 40, available: true, prepTime: 1 },
  { id: "d14", name: "Smirnoff Vodka", category: "Spirits", price: 10000, description: "Single shot", image: "🥃", abv: 37, available: true, prepTime: 1 },
  { id: "d15", name: "Virgin Mojito", category: "Mocktails", price: 12000, description: "Mint, lime, soda", image: "🍹", abv: 0, available: true, prepTime: 3 },
  { id: "d16", name: "Passion Fruit Cooler", category: "Mocktails", price: 13000, description: "Fresh passion, ginger, soda", image: "🥤", abv: 0, available: true, prepTime: 4 },
  { id: "d17", name: "Coca-Cola", category: "Soft Drinks", price: 3000, description: "Chilled 500ml", image: "🥤", abv: 0, available: true, prepTime: 1 },
  { id: "d18", name: "Sparkling Water", category: "Soft Drinks", price: 4000, description: "Imported, 330ml", image: "💧", abv: 0, available: true, prepTime: 1 },
  { id: "d19", name: "Fresh Juice", category: "Soft Drinks", price: 6000, description: "Mango / Pineapple / Orange", image: "🧃", abv: 0, available: true, prepTime: 2 },
  { id: "d20", name: "Chicken Wings", category: "Snacks", price: 18000, description: "8 pieces, choice of sauce", image: "🍗", abv: 0, available: true, popular: true, prepTime: 12 },
  { id: "d21", name: "Loaded Fries", category: "Snacks", price: 14000, description: "Cheese, bacon, jalapeños", image: "🍟", abv: 0, available: true, prepTime: 8 },
  { id: "d22", name: "Mixed Nuts", category: "Snacks", price: 8000, description: "Roasted & salted bowl", image: "🥜", abv: 0, available: true, prepTime: 1 },
];

// ---------- Tenant-scoped persistence + cross-tab sync ----------
const LS_PREFIX = "bar-os:";
const tenantKey = (tenantId: string, key: string) => `${LS_PREFIX}${tenantId}:${key}`;

const load = <T,>(fullKey: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(fullKey);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const save = (fullKey: string, value: unknown) => {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(fullKey, JSON.stringify(value)); } catch { /* noop */ }
};

function useTenantState<T>(tenantId: string | null, key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() =>
    tenantId ? load(tenantKey(tenantId, key), initial) : initial
  );

  useEffect(() => {
    if (!tenantId) return;
    setState(load(tenantKey(tenantId, key), initial));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, key]);

  useEffect(() => {
    if (!tenantId) return;
    save(tenantKey(tenantId, key), state);
  }, [tenantId, key, state]);

  useEffect(() => {
    if (!tenantId) return;
    const fullKey = tenantKey(tenantId, key);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== fullKey || e.newValue == null) return;
      try { setState(JSON.parse(e.newValue) as T); } catch { /* noop */ }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [tenantId, key]);

  return [state, setState];
}

const LETTERS = "ABCDEFGHIJKLMNOP";
const nextLetter = (existing: TableTab[]) => {
  const used = new Set(existing.map((t) => t.letter).filter(Boolean));
  for (const L of LETTERS) if (!used.has(L)) return L;
  return "?";
};

export function BarProvider({ children }: { children: ReactNode }) {
  const { currentTenant } = useTenant();
  const { registerSync } = useSync();
  const tenantId = currentTenant?.id ?? null;
  const tenantIdRef = useRef(tenantId);
  tenantIdRef.current = tenantId;

  const dbTables = useDbTables(tenantId);
  const dbDrinks = useDbDrinks(tenantId);
  const dbTabs = useDbTabs(tenantId);
  const dbOrders = useDbOrders(tenantId);
  const dbServiceRequests = useDbServiceRequests(tenantId);
  const dbLoyaltyCustomers = useDbLoyaltyCustomers(tenantId);
  const dbLoyaltyLedger = useDbLoyaltyLedger(tenantId);
  const dbVenueProfile = useDbVenueProfile(tenantId);

  const tables = dbTables ?? seedTables;
  const drinks = dbDrinks ?? seedDrinks;
  const tabs = dbTabs ?? [];
  const orders = dbOrders ?? [];
  const serviceRequests = dbServiceRequests ?? [];
  const loyaltyCustomers = dbLoyaltyCustomers ?? [];
  const loyaltyLedger = dbLoyaltyLedger ?? [];
  const [localVenueProfile, setLocalVenueProfile] = useState<VenueProfile>(() => defaultVenueProfile(currentTenant?.name ?? "My Bar"));
  const venueProfile = localVenueProfile;

  const [awardedOrderIds, setAwardedOrderIds] = useTenantState<string[]>(tenantId, "loyaltyAwarded", []);
  const [venueName, setVenueName] = useTenantState<string>(tenantId, "venueName", currentTenant?.name ?? "My Bar");
  const [venueProfileLoading, setVenueProfileLoading] = useState(false);

  useEffect(() => {
    if (currentTenant && !venueName) setVenueName(currentTenant.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTenant?.id]);

  useEffect(() => {
    if (dbVenueProfile) {
      setLocalVenueProfile(dbVenueProfile);
    }
  }, [dbVenueProfile]);

  // Load venue settings from Supabase (source of truth for staff + customers)
  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;

    void (async () => {
      setVenueProfileLoading(true);
      try {
        const profile = await VenueProfilesService.getProfile(
          tenantId,
          currentTenant?.name ?? venueName ?? "My Bar"
        );
        if (cancelled) return;
        setLocalVenueProfile(profile);
        await upsertDbVenueProfile(tenantId, profile);
        setVenueName(profile.name);
      } catch (e) {
        console.error("Failed to load venue profile:", e);
      } finally {
        if (!cancelled) setVenueProfileLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [tenantId, currentTenant?.id]);

  const updateVenueProfile = async (patch: Partial<VenueProfile>) => {
    const updated = { ...localVenueProfile, ...patch };
    setLocalVenueProfile(updated);
    await upsertDbVenueProfile(tenantId ?? "", updated);
  };

  const saveVenueProfile = useCallback(async () => {
    if (!tenantId) throw new Error("No business selected");
    const saved = await VenueProfilesService.upsertProfile(tenantId, {
      ...localVenueProfile,
      name: venueName,
    }, venueName);
    await upsertDbVenueProfile(tenantId, saved);
    setVenueName(saved.name);
  }, [tenantId, venueProfile, venueName]);

  // Set up real-time subscription for service requests
  useEffect(() => {
    if (!tenantId) return;

    const loadInitialServiceRequests = async () => {
      try {
        const requests = await ServiceRequestsService.getServiceRequests(tenantId, false);
        await db.serviceRequests.where("tenantId").equals(tenantId).delete();
        if (requests.length > 0) await db.serviceRequests.bulkPut(requests);
      } catch (error) {
        console.error('Error loading initial service requests:', error);
      }
    };

    void loadInitialServiceRequests();

    const unsubscribe = ServiceRequestsService.subscribeToServiceRequests(
      tenantId,
      async (payload) => {
        const { eventType, newRecord, oldRecord } =
          ServiceRequestsService.parseServiceRequestsRealtimePayload(payload);

        switch (eventType) {
          case 'INSERT':
            if (newRecord) {
              const newRequest = ServiceRequestsService.transformDatabaseServiceRequest(newRecord);
              const existing = await db.serviceRequests.get(newRequest.id);
              if (!existing) await db.serviceRequests.add(newRequest);
            }
            break;

          case 'UPDATE':
            if (newRecord) {
              const updatedRequest = ServiceRequestsService.transformDatabaseServiceRequest(newRecord);
              await db.serviceRequests.put(updatedRequest);
            }
            break;

          case 'DELETE':
            if (oldRecord) {
              const id = (oldRecord as { id?: string }).id;
              if (id) await db.serviceRequests.delete(id);
            }
            break;
        }
      },
      (error) => {
        if (isSocketNormalClose(error)) {
          console.warn('Service requests connection temporarily interrupted, reconnecting...');
        } else {
          console.error('Service requests real-time subscription error:', error);
        }
      },
      'staff',
      () => {
        void loadInitialServiceRequests();
      }
    );

    return unsubscribe;
  }, [tenantId]);

  // Live orders from Supabase (customer + POS) — same pattern as service requests; no toasts here.
  useEffect(() => {
    if (!tenantId) return;

    const loadRemoteOrders = async () => {
      try {
        const fetched = await OrdersService.getOrders(tenantId);
        await db.orders.where("tenantId").equals(tenantId).delete();
        if (fetched.length > 0) await db.orders.bulkPut(fetched);
      } catch (error) {
        console.error("Error loading orders for bar state:", error);
      }
    };

    void loadRemoteOrders();

    const unsubscribe = OrdersService.subscribeToOrders(
      tenantId,
      async (payload) => {
        try {
          const { eventType, newRecord, oldRecord } = OrdersService.parseOrdersRealtimePayload(payload);
          switch (eventType) {
            case "INSERT":
              if (newRecord) {
                const newOrder = OrdersService.transformDatabaseOrder(newRecord);
                const existing = await db.orders.get(newOrder.id);
                if (!existing) await db.orders.add(newOrder);
              }
              break;
            case "UPDATE":
              if (newRecord) {
                const updatedOrder = OrdersService.transformDatabaseOrder(newRecord);
                await db.orders.put(updatedOrder);
              }
              break;
            case "DELETE":
              if (oldRecord) {
                const id = (oldRecord as { id?: string }).id;
                if (id) await db.orders.delete(id);
              }
              break;
          }
        } catch (error) {
          console.error("BarContext orders realtime handler error:", error);
        }
      },
      (error) => {
        if (isSocketNormalClose(error)) {
          console.warn('Staff orders connection temporarily interrupted, reconnecting...');
        } else {
          console.error("BarContext orders subscription error:", error);
        }
      },
      "bar-context",
      () => {
        void loadRemoteOrders();
      }
    );

    return unsubscribe;
  }, [tenantId]);

  const pollTenantLive = useCallback(() => {
    if (!tenantId) return;
    void (async () => {
      try {
        const [fetchedOrders, requests] = await Promise.all([
          OrdersService.getOrders(tenantId),
          ServiceRequestsService.getServiceRequests(tenantId, false),
        ]);
        await db.orders.where("tenantId").equals(tenantId).delete();
        if (fetchedOrders.length > 0) await db.orders.bulkPut(fetchedOrders);
        await db.serviceRequests.where("tenantId").equals(tenantId).delete();
        if (requests.length > 0) await db.serviceRequests.bulkPut(requests);
      } catch (e) {
        console.error("Tenant live poll error:", e);
      }
    })();
  }, [tenantId]);

  useVisibleInterval(pollTenantLive, 4000, !!tenantId);

  const syncBarData = useCallback(async () => {
    const tid = tenantIdRef.current;
    if (!tid) return;
    await Promise.allSettled([
      OrdersService.getOrders(tid).then(async (fetched) => {
        await db.orders.where("tenantId").equals(tid).delete();
        if (fetched.length > 0) await db.orders.bulkPut(fetched);
      }).catch((e) => console.error("Sync orders failed:", e)),
      ServiceRequestsService.getServiceRequests(tid, false).then(async (requests) => {
        await db.serviceRequests.where("tenantId").equals(tid).delete();
        if (requests.length > 0) await db.serviceRequests.bulkPut(requests);
      }).catch((e) => console.error("Sync service requests failed:", e)),
      TablesService.getTables(tid).then(async (fetched) => {
        await db.tables.where("tenantId").equals(tid).delete();
        if (fetched.length > 0) await db.tables.bulkPut(fetched);
      }).catch((e) => console.error("Sync tables failed:", e)),
      TabsService.getOpenTabs(tid).then(async (fetched) => {
        await db.tabs.where("tenantId").equals(tid).delete();
        if (fetched.length > 0) await db.tabs.bulkPut(fetched);
      }).catch((e) => console.error("Sync tabs failed:", e)),
      DrinksService.getDrinks(tid).then(async (fetched) => {
        await db.drinks.where("tenantId").equals(tid).delete();
        if (fetched.length > 0) await db.drinks.bulkPut(fetched);
      }).catch((e) => console.error("Sync drinks failed:", e)),
    ]);
  }, []);

  useEffect(() => {
    if (!tenantId) return;
    const id = registerSync("bar-data", syncBarData);
    return () => {
      syncManager.enqueue("bar-sync-cleanup", async () => {}, 0);
    };
  }, [tenantId, registerSync, syncBarData]);

  useEffect(() => {
    const cleanup = syncManager.on("sync:online", () => {
      void syncBarData();
    });
    return cleanup;
  }, [syncBarData]);

  const country = currentTenant?.countryCode || "UG";
  const currency = CURRENCIES[country] || CURRENCIES.UG;
  const formatPrice = (n: number) =>
    `${currency.symbol} ${Math.round(n).toLocaleString()}`;

  // ---------- Tables ----------
  const addTable = async (t: Omit<BarTable, "id">) => {
    const newTable = { ...t, id: `t${Date.now()}`, tenantId: tenantId ?? "" };
    await upsertDbTable(tenantId ?? "", newTable);
    if (!navigator.onLine && tenantId) {
      await enqueueMutation(tenantId, "add_table", "tables", newTable.id, t);
    }
  };
  const updateTable = async (id: string, t: Partial<BarTable>) => {
    await upsertDbTable(tenantId ?? "", { ...tables.find(x => x.id === id), ...t, id } as BarTable);
    if (!navigator.onLine && tenantId) {
      await enqueueMutation(tenantId, "update_table", "tables", id, t);
    }
  };
  const setTableStatus = async (id: string, status: TableStatus) =>
    updateTable(id, { status });
  const removeTable = async (id: string) => {
    await deleteDbTable(tenantId ?? "", id);
    if (!navigator.onLine && tenantId) {
      await enqueueMutation(tenantId, "delete_table", "tables", id, {});
    }
  };

  // ---------- Drinks ----------
  const addDrink = async (d: Omit<Drink, "id">) => {
    const newDrink = { ...d, id: `d${Date.now()}` };
    await upsertDbDrink(tenantId ?? "", newDrink);
    if (!navigator.onLine && tenantId) {
      await enqueueMutation(tenantId, "add_drink", "drinks", newDrink.id, d);
    }
  };
  const updateDrink = async (id: string, d: Partial<Drink>) => {
    await upsertDbDrink(tenantId ?? "", { ...drinks.find(x => x.id === id), ...d, id } as Drink);
    if (!navigator.onLine && tenantId) {
      await enqueueMutation(tenantId, "update_drink", "drinks", id, d);
    }
  };
  const removeDrink = async (id: string) => {
    await deleteDbDrink(tenantId ?? "", id);
    if (!navigator.onLine && tenantId) {
      await enqueueMutation(tenantId, "delete_drink", "drinks", id, {});
    }
  };

  // ---------- Tabs ----------
  const getOpenTabsForTable = (tableId: string) =>
    tabs.filter((t) => t.tableId === tableId && !t.closedAt);

  const getTabById = (tabId: string) => tabs.find((t) => t.id === tabId);

  const isTableOccupied = (tableId: string) =>
    tabs.some((t) => t.tableId === tableId && !t.closedAt);

  const getEffectiveStatus = (tableId: string): TableStatus => {
    const tbl = tables.find((x) => x.id === tableId);
    if (!tbl) return "available";
    // Manual overrides win when no tabs are open
    if (isTableOccupied(tableId)) return "occupied";
    if (tbl.status === "occupied") return "available"; // stale — auto-correct
    return tbl.status;
  };

  const findOpenTabForGuest = (guestId: string) =>
    tabs.find((t) => !t.closedAt && t.guestIds?.includes(guestId));

  const linkGuestToTab = async (tabId: string, guestId: string) => {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab) return;
    const updated = { ...tab, guestIds: Array.from(new Set([...(tab.guestIds ?? []), guestId])) };
    await updateDbTab(tenantId ?? "", tabId, { guestIds: updated.guestIds });
  };

  const openTab = async (tableId: string, partySize?: number, customerName?: string, guestId?: string) => {
    const table = tables.find((t) => t.id === tableId);
    const openOnTable = getOpenTabsForTable(tableId);
    const now = new Date().toISOString();
    const tab: TableTab = {
      id: `tab${Date.now()}${Math.floor(Math.random() * 100)}`,
      tableId,
      tableNumber: table?.number ?? 0,
      openedAt: now,
      lastActivityAt: now,
      customerName,
      partySize,
      letter: nextLetter(openOnTable),
      guestIds: guestId ? [guestId] : [],
    };
    await upsertDbTab(tenantId ?? "", tab);
    if (table && table.status !== "reserved") {
      await setTableStatus(tableId, "occupied");
    }
    return tab;
  };

  const closeTab = async (tabId: string) => {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab) return;
    const now = new Date().toISOString();
    await updateDbTab(tenantId ?? "", tabId, { closedAt: now });
    const remaining = tabs.filter((t) => t.tableId === tab.tableId && !t.closedAt && t.id !== tabId);
    if (remaining.length === 0) {
      await setTableStatus(tab.tableId, "cleaning");
    }
  };

  const moveTab = async (tabId: string, newTableId: string) => {
    const tab = tabs.find((t) => t.id === tabId);
    const newTable = tables.find((t) => t.id === newTableId);
    if (!tab || !newTable || tab.tableId === newTableId) return;
    const oldTableId = tab.tableId;
    const openOnNew = getOpenTabsForTable(newTableId);
    await updateDbTab(tenantId ?? "", tabId, {
      tableId: newTableId,
      tableNumber: newTable.number,
      letter: nextLetter(openOnNew),
      lastActivityAt: new Date().toISOString(),
    });
    await Promise.all(
      orders
        .filter((o) => o.tabId === tabId)
        .map((o) => updateDbOrder(tenantId ?? "", o.id, { tableId: newTableId, tableNumber: newTable.number }))
    );
    if (newTable.status !== "reserved") await setTableStatus(newTableId, "occupied");
    const remaining = tabs.filter((t) => t.tableId === oldTableId && !t.closedAt && t.id !== tabId);
    if (remaining.length === 0) {
      const oldTable = tables.find((t) => t.id === oldTableId);
      if (oldTable && oldTable.status === "occupied") await setTableStatus(oldTableId, "available");
    }
  };

  const mergeTabs = async (sourceTabId: string, targetTabId: string) => {
    const source = tabs.find((t) => t.id === sourceTabId);
    const target = tabs.find((t) => t.id === targetTabId);
    if (!source || !target || sourceTabId === targetTabId) return;
    await Promise.all(
      orders
        .filter((o) => o.tabId === sourceTabId)
        .map((o) => updateDbOrder(tenantId ?? "", o.id, { tabId: targetTabId, tableId: target.tableId, tableNumber: target.tableNumber }))
    );
    await Promise.all(
      serviceRequests
        .filter((r) => r.tabId === sourceTabId)
        .map((r) => updateDbServiceRequest(tenantId ?? "", r.id, { tabId: targetTabId }))
    );
    await closeTab(sourceTabId);
    await updateDbTab(tenantId ?? "", targetTabId, {
      partySize: (target.partySize ?? 1) + (source.partySize ?? 1),
      lastActivityAt: new Date().toISOString(),
    });
  };

  // ---------- Orders ----------
  const placeOrder = async (tabId: string, items: OrderItem[], customerName?: string) => {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab || tab.closedAt) return null;
    const total = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const now = new Date().toISOString();
    const order: Order = {
      id: `o${Date.now()}`,
      tabId,
      tableId: tab.tableId,
      tableNumber: tab.tableNumber,
      items,
      status: "new",
      createdAt: now,
      updatedAt: now,
      total,
      customerName: customerName ?? tab.customerName,
    };
    await upsertDbOrder(tenantId ?? "", order);
    await updateDbTab(tenantId ?? "", tabId, { lastActivityAt: now });
    return order;
  };

  // ---------- Loyalty (Tenant-Isolated) ----------
  const upsertLoyaltyCustomer = async (guestId: string, patch?: Partial<TenantLoyaltyCustomer>): Promise<TenantLoyaltyCustomer> => {
    if (!tenantId) {
      throw new Error("Cannot create loyalty customer without tenant context");
    }

    const savedPhone = getLoyaltyPhone(tenantId, guestId);
    const loyaltyPatch = {
      ...patch,
      phone: patch?.phone ?? (savedPhone || undefined),
    };
    const updatedCustomer = getOrCreateTenantLoyaltyCustomer(tenantId, guestId, loyaltyCustomers, loyaltyPatch);
    
    const existing = loyaltyCustomers.find(c => c.tenantId === tenantId && c.guestId === guestId);
    if (existing) {
      await db.loyaltyCustomers.put(updatedCustomer);
    } else {
      await db.loyaltyCustomers.add(updatedCustomer);
      
      const cfg = venueProfile.loyalty;
      if (cfg?.enabled && cfg.signupBonus && cfg.signupBonus > 0 && !updatedCustomer.signupBonusAwarded) {
        const signupEntry = awardTenantLoyaltyPoints(
          tenantId,
          updatedCustomer.id,
          cfg.signupBonus,
          "signup"
        );
        
        await db.loyaltyLedger.add(signupEntry);
        await db.loyaltyCustomers.update(updatedCustomer.id, {
          pointsBalance: updatedCustomer.pointsBalance + cfg.signupBonus!,
          signupBonusAwarded: true,
        });
      }
    }

    return updatedCustomer;
  };

  const recordLoyaltyEntry: BarContextType["recordLoyaltyEntry"] = async (entry) => {
    if (!tenantId) {
      throw new Error("Cannot record loyalty entry without tenant context");
    }

    if (!validateTenantLoyaltyOperation(tenantId, entry.customerId, loyaltyCustomers)) {
      throw new Error("Customer does not belong to current tenant");
    }

    const tenantEntry = awardTenantLoyaltyPoints(
      tenantId,
      entry.customerId,
      entry.pointsDelta,
      entry.reason,
      {
        tabId: entry.tabId,
        orderId: entry.orderId,
        amountCurrency: entry.amountCurrency,
        ruleId: entry.ruleId,
        expiresAt: entry.expiresAt,
      }
    );

    await db.loyaltyLedger.add(tenantEntry);
    const customer = loyaltyCustomers.find(c => c.id === entry.customerId);
    if (customer) {
      await db.loyaltyCustomers.update(entry.customerId, {
        pointsBalance: customer.pointsBalance + entry.pointsDelta,
        updatedAt: tenantEntry.createdAt,
      });
    }
  };

  const getLoyaltyBalance = (customerId: string) => {
    if (!tenantId) return 0;
    return getTenantLoyaltyBalance(tenantId, customerId, loyaltyCustomers);
  };

  const redeemLoyaltyPoints = async (customerId: string, points: number, rewardId?: string, cashValue?: number): Promise<boolean> => {
    if (!tenantId) return false;

    // Validate customer belongs to this tenant and has sufficient balance
    const customer = loyaltyCustomers.find(c => c.tenantId === tenantId && c.id === customerId);
    if (!customer || customer.pointsBalance < points) {
      return false;
    }

    const redeemEntry = redeemTenantLoyaltyPoints(tenantId, customerId, points, rewardId, cashValue);
    
    await db.loyaltyLedger.add(redeemEntry);
    if (customer) {
      await db.loyaltyCustomers.update(customerId, {
        pointsBalance: customer.pointsBalance - points,
        updatedAt: redeemEntry.createdAt,
      });
    }

    return true;
  };

  const drinkCategoryById = (drinkId: string) =>
    drinks.find((d) => d.id === drinkId)?.category;

  const setOrderStatus = async (orderId: string, status: OrderStatus) => {
    await updateDbOrder(tenantId ?? "", orderId, { status, updatedAt: new Date().toISOString() });
    if (status === "served") {
      const order = orders.find((o) => o.id === orderId);
      const cfg = venueProfile.loyalty;
      if (!order || !cfg?.enabled || awardedOrderIds.includes(orderId)) return;
      const tab = tabs.find((t) => t.id === order.tabId);
      const guestId = tab?.guestIds?.[0];
      if (!guestId) return;
      const customer = await upsertLoyaltyCustomer(guestId);
      const points = computeOrderPoints(order, cfg, drinkCategoryById, new Date());
      if (points > 0) {
        const expiresAt = cfg.expiryDays && cfg.expiryDays > 0
          ? new Date(Date.now() + cfg.expiryDays * 86400000).toISOString()
          : undefined;
        await recordLoyaltyEntry({
          customerId: customer.id,
          tabId: order.tabId,
          orderId: order.id,
          pointsDelta: points,
          reason: "earn",
          amountCurrency: order.total,
          expiresAt,
        });
      }
      const loyaltyCustomer = loyaltyCustomers.find(c => c.id === customer.id);
      if (loyaltyCustomer) {
        await db.loyaltyCustomers.update(customer.id, {
          totalSpent: loyaltyCustomer.totalSpent + order.total,
          updatedAt: new Date().toISOString(),
        });
      }
      setAwardedOrderIds((p) => [...p, orderId]);
    }
  };

  const getOrdersForTab = (tabId: string) => orders.filter((o) => o.tabId === tabId);
  const getOrdersForTable = (tableId: string) => orders.filter((o) => o.tableId === tableId);


  // ---------- Service requests ----------
  const callService = async (
    tabId: string,
    type: ServiceRequest["type"],
    note?: string,
    extra?: { chargeAmount?: number; chargeLabel?: string; split?: ServiceRequest["split"] }
  ) => {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab) return;
    const now = new Date().toISOString();
    const charge = extra?.chargeAmount && extra.chargeAmount > 0 ? extra.chargeAmount : 0;
    const label = extra?.chargeLabel ?? (type === "water" ? "Bottled water" : "Service");

    const newRequest: ServiceRequest = {
      id: `sr${Date.now()}`,
      tabId,
      tableId: tab.tableId,
      tableNumber: tab.tableNumber,
      type,
      createdAt: now,
      resolved: false,
      note,
      chargedAmount: charge || undefined,
      split: extra?.split,
    };
    await db.serviceRequests.add(newRequest);

    if (charge > 0) {
      const virtualOrder: Order = {
        id: `o${Date.now()}svc`,
        tabId,
        tableId: tab.tableId,
        tableNumber: tab.tableNumber,
        items: [{ drinkId: `svc-${type}`, name: label, price: charge, quantity: 1 }],
        status: "new",
        createdAt: now,
        updatedAt: now,
        total: charge,
        customerName: tab.customerName,
      };
      await db.orders.add(virtualOrder);
    }

    await updateDbTab(tenantId ?? "", tabId, { lastActivityAt: now });
  };
  const acknowledgeServiceRequest = async (id: string) => {
    if (!tenantId) return;
    
    await updateDbServiceRequest(tenantId, id, { acknowledgedAt: new Date().toISOString() });
    
    try {
      await ServiceRequestsService.acknowledgeServiceRequest(tenantId, id);
    } catch (error) {
      console.error('Error acknowledging service request:', error);
      await updateDbServiceRequest(tenantId, id, { acknowledgedAt: undefined });
    }
  };

  const resolveServiceRequest = async (id: string) => {
    if (!tenantId) return;
    
    const request = serviceRequests.find(r => r.id === id);
    if (request) {
      await updateDbServiceRequest(tenantId, id, {
        resolved: true,
        acknowledgedAt: request.acknowledgedAt || new Date().toISOString(),
      });
    }
    
    try {
      await ServiceRequestsService.resolveServiceRequest(tenantId, id);
    } catch (error) {
      console.error('Error resolving service request:', error);
      if (request) {
        await updateDbServiceRequest(tenantId, id, { resolved: false });
      }
    }
  };

  const value = useMemo<BarContextType>(
    () => ({
      tables, addTable, updateTable, setTableStatus, removeTable,
      drinks, addDrink, updateDrink, removeDrink,
      tabs, openTab, closeTab, moveTab, mergeTabs,
      getOpenTabsForTable, getTabById, isTableOccupied, getEffectiveStatus,
      findOpenTabForGuest, linkGuestToTab,
      orders, placeOrder, setOrderStatus, getOrdersForTab, getOrdersForTable,
      serviceRequests, callService, acknowledgeServiceRequest, resolveServiceRequest,
      currency, formatPrice,
      venueName, setVenueName,
      venueProfile, venueProfileLoading, updateVenueProfile, saveVenueProfile,
      loyaltyCustomers, loyaltyLedger,
      upsertLoyaltyCustomer, recordLoyaltyEntry, getLoyaltyBalance, redeemLoyaltyPoints,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tables, drinks, tabs, orders, serviceRequests, currency, venueName, venueProfile, loyaltyCustomers, loyaltyLedger]
  );

  return <BarContext.Provider value={value}>{children}</BarContext.Provider>;
}

export function useBar() {
  const ctx = useContext(BarContext);
  if (!ctx) throw new Error("useBar must be used within BarProvider");
  return ctx;
}
