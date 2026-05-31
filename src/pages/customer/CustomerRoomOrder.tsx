import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useCustomerData, useCustomerRooms } from "@/hooks/use-customer-data";
import { useCustomerOrders } from "@/hooks/use-customer-orders";
import { useCustomerServiceRequests } from "@/hooks/use-customer-service-requests";
import { useDeferredAction } from "@/hooks/use-deferred-action";
import { AddItemSheet } from "@/components/customer/AddItemSheet";
import { SplitBillModal } from "@/components/customer/SplitBillModal";
import { WaterRequestModal } from "@/components/customer/WaterRequestModal";
import { MoveRoomPickerDialog } from "@/components/move-tab/MoveRoomPickerDialog";
import {
  Beer, ArrowLeft, Moon, Sun, Plus, Search,
  Loader2, RefreshCw, Minus, Receipt, CheckCircle, ChefHat,
  BellRing, Droplet, ArrowRightLeft, ChevronDown, ChevronUp, CalendarDays, Bed
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/hooks/use-theme";
import { useBar } from "@/context/BarContext";
import { Drink } from "@/types/bar";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getOrCreateGuestId } from "@/lib/customer-session";
import { useCustomerSessionGate } from "@/hooks/use-customer-session-gate";
import { CustomerStartTabModal } from "@/components/customer/CustomerStartTabModal";
import { CustomerWelcomeBackModal } from "@/components/customer/CustomerWelcomeBackModal";
import { CustomerResumeTabModal } from "@/components/customer/CustomerResumeTabModal";
import { TabsService } from "@/services/tabs";
import { getOrderingSettings } from "@/lib/venue-ordering";
import { computeOrderPoints } from "@/lib/loyalty";
import { recordRoomChargeOnTab } from "@/services/chargeable-tab-lines";
import { LoyaltyPhonePrompt } from "@/components/customer/LoyaltyPhonePrompt";
import { getLoyaltyPhone, saveLoyaltyPhone, shouldPromptForLoyaltyPhone, skipLoyaltyPhonePrompt } from "@/lib/loyalty-phone";

const CART_KEY = "bar-os:cart";

interface CartItem {
  drink: Drink;
  quantity: number;
  notes?: string;
  addedAt: number;
}

function saveCart(cart: CartItem[], roomId?: string) {
  if (typeof window === "undefined") return;
  try {
    const key = roomId ? `${CART_KEY}-${roomId}` : CART_KEY;
    localStorage.setItem(key, JSON.stringify(cart));
  } catch {
    // Ignore storage errors
  }
}

export default function CustomerRoomOrder() {
  const { roomId: rawRoomId = "" } = useParams();
  const roomId = rawRoomId && rawRoomId !== "undefined" ? rawRoomId : "";
  const navigate = useNavigate();
  const { tenant, room, drinks, venueProfile, loading, error, refreshData } = useCustomerData(undefined, roomId);
  const seat = room;
  const seatId = roomId;
  const seatLabel = `Room ${room?.number ?? ""}`;
  const seatTabNumber = 0;
  const cartStorageId = seatId;
  const orderingSettings = getOrderingSettings(venueProfile);
  const { theme, toggle } = useTheme();
  const { loyaltyCustomers, upsertLoyaltyCustomer } = useBar();

  const guestId = useMemo(() => getOrCreateGuestId(), []);

  const session = useCustomerSessionGate({
    tenantId: tenant?.id,
    roomId,
    roomNumber: room?.number,
    guestId,
    enabled: !!tenant?.id && !!roomId && !!guestId && !!room && !loading,
  });

  const sessionReady = session.phase === "ready";
  const currentLoyaltyCustomer = tenant?.id
    ? loyaltyCustomers.find((customer) => customer.tenantId === tenant.id && customer.guestId === guestId)
    : undefined;

  const {
    orders: guestOrders,
    loading: ordersLoading,
    error: ordersError,
    placeOrder,
    refreshOrders,
  } = useCustomerOrders({
    tenantId: tenant?.id || '',
    roomId,
    roomNumber: room?.number,
    guestId: guestId,
    tableId: '',
    activeTabId: session.activeTab?.id,
    enabled: sessionReady && !!tenant?.id && !!roomId && !!guestId && !!room,
  });

  const {
    serviceRequests,
    loading: serviceRequestsLoading,
    error: serviceRequestsError,
    createServiceRequest,
  } = useCustomerServiceRequests({
    tenantId: tenant?.id || '',
    roomId,
    roomNumber: room?.number,
    tableId: '',
    enabled: !!tenant?.id && !!roomId,
  });

  const {
    rooms: availableRooms,
    loading: roomsLoading,
    error: roomsError,
  } = useCustomerRooms();

  // ─── Number of days staying feature ───
  const [showDaysModal, setShowDaysModal] = useState(false);
  const [numberOfDays, setNumberOfDays] = useState(() => {
    if (typeof window === "undefined") return 1;
    try {
      const saved = localStorage.getItem(`bar-os:room-days-${roomId}`);
      return saved ? parseInt(saved, 10) : 1;
    } catch {
      return 1;
    }
  });
  const [daysAction, setDaysAction] = useState<"bill" | "checkout" | null>(null);

  const saveNumberOfDays = (days: number) => {
    setNumberOfDays(days);
    try {
      localStorage.setItem(`bar-os:room-days-${roomId}`, String(days));
    } catch {
      // Ignore storage errors
    }
  };

  const roomChargeRecordedRef = useRef(false);
  const roomNightlyPrice = room?.pricePerNight ?? 0;
  const roomTotalCharge = roomNightlyPrice * numberOfDays;

  // ─── Handlers that require number of days ───

  const promptDaysForBill = () => {
    setDaysAction("bill");
    setShowDaysModal(true);
  };

  const promptDaysForCheckout = () => {
    setDaysAction("checkout");
    setShowDaysModal(true);
  };

  const handleDaysConfirmed = async () => {
    if (!daysAction) return;
    setShowDaysModal(false);
    if (daysAction === "bill") {
      await handleRequestBill();
    } else {
      await handleCloseTab();
    }
    setDaysAction(null);
  };

  // ─── Service request handlers ───

  const ensureTab = async (): Promise<string | undefined> => {
    const existing = guestOrders.length > 0 ? guestOrders[0].tabId : undefined;
    if (existing) return existing;

    try {
      const { ensureGuestTabForSeat } = await import('@/lib/customer-seat-tabs');
      return await ensureGuestTabForSeat({
        tenantId: tenant!.id,
        guestId,
        roomId,
        roomNumber: room?.number,
      });
    } catch (error) {
      console.error('Error creating/finding tab:', error);
      return undefined;
    }
  };

  const handleCallWaiter = async () => {
    if (!room || !tenant) {
      toast.error('Unable to send request. Please try again.');
      return;
    }

    const tabIdToUse = await ensureTab();
    if (!tabIdToUse) {
      toast.error('Unable to send request. Please try again.');
      return;
    }

    const request = await createServiceRequest('waiter', 'Customer needs assistance', undefined, undefined, tabIdToUse, seatTabNumber);
    if (request) {
      toast.success("Waiter called! They'll be with you shortly.");
    }
  };

  const handleRequestWater = async () => {
    setShowWaterModal(true);
  };

  const handleWaterRequest = async (quantity: number) => {
    if (!room || !tenant) {
      toast.error('Unable to send request. Please try again.');
      return;
    }

    const tabIdToUse = await ensureTab();
    if (!tabIdToUse) {
      toast.error('Unable to send request. Please try again.');
      return;
    }

    const note = `Customer requested ${quantity} bottle${quantity !== 1 ? 's' : ''} of water`;
    const unitPrice = venueProfile?.waterPrice ?? 0;
    const chargedAmount = unitPrice > 0 ? unitPrice * quantity : undefined;
    const request = await createServiceRequest(
      'water',
      note,
      chargedAmount,
      undefined,
      tabIdToUse,
      seatTabNumber,
      chargedAmount && unitPrice > 0
        ? {
            unitPrice,
            quantity,
            label: venueProfile?.waterLabel ?? 'Bottled water (500ml)',
          }
        : undefined
    );
    if (request) {
      if (chargedAmount && chargedAmount > 0) {
        void refreshOrders();
        toast.success(
          `${quantity} bottle${quantity !== 1 ? 's' : ''} of water added to your tab (${formatPrice(chargedAmount)}).`
        );
      } else {
        toast.success(`${quantity} bottle${quantity !== 1 ? 's' : ''} of water requested! It will be brought to your room.`);
      }
    }
  };

  const handleRequestBill = async () => {
    if (!room || !tenant) {
      toast.error('Unable to send request. Please try again.');
      return;
    }

    const tabIdToUse = await ensureTab();
    if (!tabIdToUse) {
      toast.error('Unable to send request. Please try again.');
      return;
    }

    // Record the room charge if not already done
    if (!roomChargeRecordedRef.current && roomNightlyPrice > 0 && numberOfDays > 0) {
      roomChargeRecordedRef.current = true;
      void recordRoomChargeOnTab({
        tenantId: tenant.id,
        tabId: tabIdToUse,
        roomId: room.id,
        roomNumber: room.number,
        pricePerNight: roomNightlyPrice,
        numberOfDays,
      });
    }

    const request = await createServiceRequest('bill', `Customer requested the bill (${numberOfDays} day${numberOfDays !== 1 ? 's' : ''})`, undefined, undefined, tabIdToUse, seatTabNumber);
    if (request) {
      toast.success("Bill requested! It will be prepared for you.");
    }
  };

  const handleSplitBill = async () => {
    if (guestOrders.length === 0) {
      toast.error('No orders to split. Please place an order first.');
      return;
    }
    setShowSplitBillModal(true);
  };

  const handleSplitBillRequest = async (note?: string, split?: any) => {
    if (!room || !tenant) {
      toast.error('Unable to send request. Please try again.');
      return;
    }

    const tabIdToUse = await ensureTab();
    if (!tabIdToUse) {
      toast.error('Unable to send request. Please try again.');
      return;
    }

    const request = await createServiceRequest('bill', note || 'Customer wants to split the bill', undefined, split, tabIdToUse, seatTabNumber);
    if (request) {
      toast.success("Split bill requested! Staff will help you split the payment.");
    }
  };

  const getCurrentTenantSlug = () => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('tenant');
  };

  // ─── State ───

  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedDrink, setSelectedDrink] = useState<Drink | null>(null);
  const [showLoyaltyPhonePrompt, setShowLoyaltyPhonePrompt] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [showSplitBillModal, setShowSplitBillModal] = useState(false);
  const [showWaterModal, setShowWaterModal] = useState(false);
  const [showMoveTabModal, setShowMoveTabModal] = useState(false);
  const [movePickerLetter, setMovePickerLetter] = useState<string | undefined>();
  const [isMovingTab, setIsMovingTab] = useState(false);
  const [isOrderSummaryMinimized, setIsOrderSummaryMinimized] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const saved = localStorage.getItem("bar-os:order-summary-minimized");
      return saved === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!tenant?.id || !guestId) return;
    void upsertLoyaltyCustomer(guestId);
  }, [tenant?.id, guestId, upsertLoyaltyCustomer]);

  useEffect(() => {
    if (!tenant?.id || !guestId || !venueProfile?.loyalty?.enabled) return;
    if (shouldPromptForLoyaltyPhone(tenant.id, guestId)) {
      setShowLoyaltyPhonePrompt(true);
    }
  }, [tenant?.id, guestId, venueProfile?.loyalty?.enabled]);

  const handleSaveLoyaltyPhone = (phone: string) => {
    if (!tenant?.id || !guestId) return;
    const result = saveLoyaltyPhone(tenant.id, guestId, phone);
    if (!result.success) {
      toast.error(result.error || "Failed to save phone number");
      return;
    }
    setShowLoyaltyPhonePrompt(false);
    toast.success("Phone number saved for loyalty tracking.");
  };

  const handleSkipLoyaltyPhone = () => {
    if (!tenant?.id || !guestId) return;
    skipLoyaltyPhonePrompt(tenant.id, guestId);
    setShowLoyaltyPhonePrompt(false);
  };

  useEffect(() => {
    const currentRoomKey = `${CART_KEY}-${roomId}`;
    const storedCart = localStorage.getItem(currentRoomKey);

    if (storedCart) {
      try {
        setCart(JSON.parse(storedCart));
      } catch {
        setCart([]);
      }
    } else {
      setCart([]);
    }
  }, [roomId]);

  useEffect(() => {
    if (!showMoveTabModal || !tenant?.id || !guestId) {
      setMovePickerLetter(undefined);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const { TabsService } = await import("@/services/tabs");
        const t = await TabsService.findOpenTabForGuest(tenant.id, guestId);
        if (!cancelled) setMovePickerLetter(t?.letter);
      } catch {
        if (!cancelled) setMovePickerLetter(undefined);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showMoveTabModal, tenant?.id, guestId]);

  const formatPrice = (price: number) => {
    const country = tenant?.country_code || "UG";
    const symbol = country === "UG" ? "UGX" : "$";
    return `${symbol} ${Math.round(price).toLocaleString()}`;
  };

  const filteredDrinks = useMemo(() => {
    let filtered = drinks;

    if (searchQuery) {
      filtered = filtered.filter(drink =>
        drink.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        drink.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedCategory !== "All") {
      filtered = filtered.filter(drink => drink.category === selectedCategory);
    }

    return filtered;
  }, [drinks, searchQuery, selectedCategory]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(drinks.map(d => d.category).filter(Boolean)));
    return ["All", ...cats];
  }, [drinks]);

  const cartTotal = cart.reduce((sum, item) => sum + (item.drink.price * item.quantity), 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const calculatedLoyaltyPoints = useMemo(() => {
    if (!venueProfile?.loyalty?.enabled) return 0;

    return guestOrders.reduce((sum, order) => {
      if (order.status !== "served") return sum;
      return sum + computeOrderPoints(order, venueProfile.loyalty, (drinkId) => drinks.find((drink) => drink.id === drinkId)?.category);
    }, 0);
  }, [drinks, guestOrders, venueProfile?.loyalty]);

  const visibleLoyaltyPoints = Math.max(currentLoyaltyCustomer?.pointsBalance ?? 0, calculatedLoyaltyPoints);

  const addToCart = (drink: Drink, quantity: number, notes?: string) => {
    if (!orderingSettings.allowSelfService) {
      toast.error("Self-service ordering is turned off. Please call staff to order.");
      return;
    }
    const newCart = [...cart];
    const existingIndex = newCart.findIndex(item =>
      item.drink.id === drink.id && item.notes === notes
    );

    if (existingIndex >= 0) {
      newCart[existingIndex].quantity += quantity;
    } else {
      newCart.push({
        drink,
        quantity,
        notes,
        addedAt: Date.now()
      });
    }

    setCart(newCart);
    saveCart(newCart, roomId);
    setSelectedDrink(null);
    toast.success(`Added ${drink.name} to cart`);
  };

  const updateCartItem = (index: number, quantity: number) => {
    const newCart = [...cart];
    if (quantity <= 0) {
      newCart.splice(index, 1);
    } else {
      newCart[index].quantity = quantity;
    }
    setCart(newCart);
    saveCart(newCart, roomId);
  };

  const clearCart = () => {
    setCart([]);
    saveCart([], roomId);
    toast.success("Cart cleared");
  };

  const placeOrderFromCart = useCallback(async () => {
    if (!orderingSettings.allowSelfService) {
      toast.error("Self-service ordering is turned off. Please call staff to order.");
      return null;
    }
    if (cart.length === 0) {
      toast.error("Your cart is empty");
      return null;
    }
    if (!room || !tenant) {
      toast.error("Room information not available");
      return null;
    }
    const tabId = session.activeTab?.id;
    if (!tabId) {
      toast.error("No active tab found. Please try again.");
      return null;
    }
    const orderItems = cart.map((item) => ({
      drinkId: item.drink.id,
      name: item.drink.name,
      price: item.drink.price,
      ...(item.drink.costPrice != null && item.drink.costPrice >= 0
        ? { unitCost: item.drink.costPrice }
        : {}),
      quantity: item.quantity,
      notes: item.notes,
    }));
    const order = await placeOrder(orderItems);
    if (order) {
      // Record the room charge on the first order so it appears on the tab and bill
      if (!roomChargeRecordedRef.current && roomNightlyPrice > 0 && numberOfDays > 0) {
        roomChargeRecordedRef.current = true;
        void recordRoomChargeOnTab({
          tenantId: tenant.id,
          tabId,
          roomId: room.id,
          roomNumber: room.number,
          pricePerNight: roomNightlyPrice,
          numberOfDays,
        });
      }
      toast.success(
        orderingSettings.requireStaffConfirmation
          ? "Order sent! Staff will confirm it before the bar starts preparing."
          : "Order placed successfully! Staff will prepare your drinks."
      );
      setCart([]);
      saveCart([], roomId);
    }
    return order;
  }, [cart, room, tenant, placeOrder, roomId, orderingSettings, roomNightlyPrice, numberOfDays, session.activeTab?.id]);

  const { run: submitOrderRun, pending: isPlacingOrder } = useDeferredAction(placeOrderFromCart, {
    timeoutAfter: 30000,
    slowAfter: 2000,
    slowMessage: "Still sending your order…",
    timeoutMessage: "Couldn't place your order in time. Please check your connection and try again.",
    minVisibleMs: 400,
  });

  const handleMoveTab = () => {
    if (!tenant?.id || !guestId) {
      toast.error("Unable to move tab. Please refresh and try again.");
      return;
    }
    setShowMoveTabModal(true);
  };

  const customerMoveRoomFilter = useCallback(
    (r: any) => r.status !== "reserved" && r.status !== "maintenance" && r.status !== "out_of_order",
    []
  );

  const handleMoveTabConfirmRoom = async (newRoomId: string) => {
    if (!tenant || !room) {
      toast.error("Unable to move tab. Please try again.");
      return;
    }

    const dest = availableRooms.find((r) => r.id === newRoomId);
    if (!dest) {
      toast.error("That room is not available.");
      return;
    }

    setIsMovingTab(true);
    try {
      const { TabsService } = await import("@/services/tabs");

      let tab = await TabsService.findOpenTabForGuest(tenant.id, guestId);

      if (!tab) {
        const openHere = await TabsService.getOpenTabsForRoom(tenant.id, roomId);
        const shared = openHere.find((t) => t.guestIds?.includes(guestId));
        if (shared) {
          tab = shared;
        }
      }

      if (!tab) {
        toast.error(
          "We could not find an open tab for you in this room. Place an order or use Call waiter first, then try again."
        );
        setShowMoveTabModal(false);
        return;
      }

      if (tab.roomId === newRoomId) {
        toast.info("You are already in this room.");
        setShowMoveTabModal(false);
        return;
      }

      const moved = await TabsService.moveTabToRoom(tenant.id, tab.id, newRoomId, dest.number);

      if (session.phase !== "ready") {
        session.continueExistingTab(moved);
      }

      setShowMoveTabModal(false);

      // Refresh days setting for new room
      try {
        const saved = localStorage.getItem(`bar-os:room-days-${newRoomId}`);
        setNumberOfDays(saved ? parseInt(saved, 10) : 1);
      } catch {
        setNumberOfDays(1);
      }

      toast.success(`Tab moved to Room ${dest.number}. Loading your new room…`);

      const qs = window.location.search || "";
      if (newRoomId !== roomId) {
        navigate(`/r/${newRoomId}${qs}`, { replace: true });
      } else {
        await refreshOrders();
      }
    } catch (err) {
      console.error("Error moving tab to room:", err);
      toast.error(
        err instanceof Error ? err.message : "Failed to move tab. Please try again or ask staff for help."
      );
    } finally {
      setIsMovingTab(false);
    }
  };

  const venueName = tenant?.name || 'Bar';

  const handleSessionStartTab = async (partySize: number) => {
    if (!room) return;
    await session.startNewTab(partySize, 0);
    toast.success("Your tab is open — add drinks when you're ready.");
  };

  const handleReturnToPreviousRoom = () => {
    if (!session.existingTab) return;
    const qs = window.location.search || "";
    navigate(`/r/${session.existingTab.roomId}${qs}`, { replace: true });
  };

  const handleWelcomeBackStartFresh = async () => {
    if (!tenant?.id || !session.existingTab) return;
    try {
      await TabsService.removeGuestFromTab(tenant.id, session.existingTab.id, guestId);
      await session.recheckSession();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start a new tab");
    }
  };

  const handleResumeContinue = () => {
    if (session.existingTab) session.continueExistingTab(session.existingTab);
  };

  const handleResumeStartFresh = async () => {
    if (!tenant?.id || !session.existingTab) return;
    try {
      await TabsService.removeGuestFromTab(tenant.id, session.existingTab.id, guestId);
      await session.recheckSession();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start a new tab");
    }
  };

  const handleCloseTab = useCallback(async () => {
    if (!tenant?.id || !guestId) {
      toast.error("Unable to close tab. Please refresh and try again.");
      return;
    }

    try {
      const { TabsService } = await import("@/services/tabs");

      const tab = await TabsService.findOpenTabForGuest(tenant.id, guestId);
      if (!tab) {
        toast.error("No open tab found to close.");
        return;
      }

      // Record the room charge if not already done
      if (!roomChargeRecordedRef.current && room && roomNightlyPrice > 0 && numberOfDays > 0) {
        roomChargeRecordedRef.current = true;
        void recordRoomChargeOnTab({
          tenantId: tenant.id,
          tabId: tab.id,
          roomId: room.id,
          roomNumber: room.number,
          pricePerNight: roomNightlyPrice,
          numberOfDays,
        });
      }

      await TabsService.closeTab(tenant.id, tab.id);

      if (room) {
        const remaining = await TabsService.getOpenTabsForRoom(tenant.id, room.id);
        if (remaining.length === 0) {
          const { RoomsService } = await import("@/services/rooms");
          await RoomsService.updateRoomStatus(tenant.id, room.id, "cleaning").catch(() => undefined);
        }
      }

      toast.success("Your room tab is closed. Thank you for staying with us!");

      const tenantSlug = tenant.slug;
      navigate(tenantSlug ? `/rooms?tenant=${tenantSlug}` : "/rooms", { replace: true });
    } catch (err) {
      console.error("Error closing tab:", err);
      toast.error(
        err instanceof Error ? err.message : "Failed to close tab. Please ask staff for help."
      );
    }
  }, [tenant, guestId, room, navigate]);

  // ─── Loading / error / session states ───

  if (isMovingTab) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex items-center gap-3 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="text-lg">Moving to new room...</span>
          </div>
          <p className="text-sm text-muted-foreground max-w-md">
            Please wait while we transfer your tab to the new room. You'll be redirected shortly.
          </p>
        </div>
      </div>
    );
  }

  if (loading || session.phase === "checking") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>{loading ? "Loading menu..." : "Checking your tab..."}</span>
        </div>
      </div>
    );
  }

  if (error) {
    const isBusinessError = error.includes('Business not specified');

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-6 text-center max-w-md">
          <h2 className="text-lg font-semibold mb-2 text-foreground">
            {isBusinessError ? "Business Not Found" : "Unable to Load Menu"}
          </h2>
          <p className="text-muted-foreground mb-4">
            {isBusinessError
              ? "Please scan a valid QR code from a room, or use a proper business link."
              : error
            }
          </p>
          <div className="space-y-2">
            <Button onClick={refreshData} className="gap-2 w-full">
              <RefreshCw className="h-4 w-4" />
              Try Again
            </Button>
            {isBusinessError && (
              <Button variant="outline" asChild className="w-full">
                <Link to="/scan">
                  Scan QR Code
                </Link>
              </Button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  if (!room || !tenant) {
    const tenantSlug = getCurrentTenantSlug();

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-6 text-center max-w-md">
          <h2 className="text-lg font-semibold mb-2 text-foreground">Room not found</h2>
          <p className="text-muted-foreground mb-4">
            {tenantSlug
              ? `This room may not exist or may not be available for ordering at ${tenantSlug}.`
              : "Please scan a valid QR code from a room."}
          </p>
          <div className="space-y-2">
            <Button onClick={refreshData} className="gap-2 w-full">
              <RefreshCw className="h-4 w-4" />
              Try Again
            </Button>
            <Button variant="outline" asChild className="w-full">
              <Link to={tenantSlug ? `/rooms?tenant=${tenantSlug}` : "/rooms"}>
                <ArrowLeft className="h-4 w-4 mr-1" />
                Browse Rooms
              </Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (session.phase === "start_tab") {
    return (
      <CustomerStartTabModal
        seatLabel={seatLabel}
        busy={session.busy}
        onStart={(partySize) => void handleSessionStartTab(partySize)}
      />
    );
  }

  if (session.phase === "resume_same_table" && session.existingTab) {
    return (
      <CustomerResumeTabModal
        seatLabel={seatLabel}
        tabLetter={session.existingTab.letter}
        busy={session.busy}
        onContinue={handleResumeContinue}
        onStartFresh={() => void handleResumeStartFresh()}
      />
    );
  }

  if (session.phase === "welcome_back" && session.existingTab) {
    return (
      <CustomerWelcomeBackModal
        previousSeatLabel={`Room ${session.existingTab.roomNumber}`}
        currentSeatLabel={seatLabel}
        busy={session.busy || isMovingTab}
        onMoveToCurrentSeat={() => void handleMoveTabConfirmRoom(roomId)}
        onReturnToPreviousSeat={handleReturnToPreviousRoom}
        onStartFreshHere={() => void handleWelcomeBackStartFresh()}
      />
    );
  }

  const activeTab = session.activeTab;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Beer className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground leading-tight">{venueName}</p>
              <p className="text-[10px] text-muted-foreground leading-tight">{seatLabel}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggle}>
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/rooms${window.location.search}`}>
                <ArrowLeft className="h-4 w-4 mr-1" />
                Back
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Days-staying banner */}
      <div className="max-w-4xl mx-auto px-4 pt-4">
        <Card className="p-3 bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm text-blue-700 dark:text-blue-300">
              <CalendarDays className="h-4 w-4" />
              <span>Staying for</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="flex items-center border border-blue-200 dark:border-blue-700 rounded-md overflow-hidden bg-white dark:bg-blue-900">
                <button
                  onClick={() => saveNumberOfDays(Math.max(1, numberOfDays - 1))}
                  className="px-2 py-1 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors"
                  disabled={numberOfDays <= 1}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="px-3 py-1 text-sm font-semibold text-blue-900 dark:text-blue-100 min-w-[40px] text-center tabular-nums">
                  {numberOfDays}
                </span>
                <button
                  onClick={() => saveNumberOfDays(Math.min(30, numberOfDays + 1))}
                  className="px-2 py-1 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-800 transition-colors"
                  disabled={numberOfDays >= 30}
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
              <span className="text-sm text-blue-700 dark:text-blue-300">
                day{numberOfDays !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
          {roomNightlyPrice > 0 && (
            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-blue-200 dark:border-blue-800 text-xs text-blue-600 dark:text-blue-400">
              <Bed className="h-3 w-3" />
              <span>{formatPrice(roomNightlyPrice)} / night</span>
              <span className="text-blue-300 dark:text-blue-600">|</span>
              <span className="font-semibold">{formatPrice(roomTotalCharge)} total</span>
            </div>
          )}
        </Card>
      </div>

      <main
        className={cn(
          "max-w-4xl mx-auto px-4 py-4",
          cart.length > 0 ? "pb-[min(52vh,28rem)] sm:pb-96" : "pb-24"
        )}
      >

        {!orderingSettings.allowSelfService && (
          <Card className="mb-4 p-4 border-warning/40 bg-warning/10">
            <p className="text-sm text-foreground">
              Mobile ordering is paused at this venue. Use the buttons below to call staff or request your bill.
            </p>
          </Card>
        )}

        {venueProfile?.loyalty?.enabled && (
          <Card className="mb-4 p-4 border-primary/20 bg-primary/5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-primary font-semibold">Loyalty balance</p>
                <p className="text-sm text-muted-foreground">
                  {venueProfile.loyalty.programName || "Loyalty Club"} points for this venue
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-semibold text-foreground">{visibleLoyaltyPoints}</p>
                <p className="text-xs text-muted-foreground">points available</p>
              </div>
            </div>
          </Card>
        )}

        {/* Tab & service card */}
        <Card className="mb-6 p-6 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 border-green-200 dark:border-green-800">
          {orderingSettings.showRunningTabToCustomer && (
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-sm font-medium text-green-700 dark:text-green-300 uppercase tracking-wide">
                  YOUR TAB • {activeTab?.letter ?? "A"}
                </p>
                {!ordersLoading && !ordersError && (
                  <div className="flex items-center gap-1">
                    <div className="h-1.5 w-1.5 bg-green-500 rounded-full animate-pulse"></div>
                    <span className="text-xs text-green-600 dark:text-green-400">live</span>
                  </div>
                )}
              </div>
              <p className="text-3xl font-bold text-green-900 dark:text-green-100">
                {formatPrice(
                  cartTotal +
                  guestOrders.reduce((sum, order) => sum + order.total, 0) +
                  (roomNightlyPrice > 0 && numberOfDays > 0 && !roomChargeRecordedRef.current ? roomTotalCharge : 0)
                )}
              </p>
              <p className="text-sm text-green-600 dark:text-green-400 mt-1">
                {cartItemCount + guestOrders.reduce((sum, order) => sum + order.items.reduce((s, i) => s + i.quantity, 0), 0)} items • {guestOrders.length} order{guestOrders.length !== 1 ? 's' : ''} • {numberOfDays} day{numberOfDays !== 1 ? 's' : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-green-600 dark:text-green-400">
                <Beer className="h-8 w-8" />
              </div>
              {(guestOrders.length > 0 || ordersLoading || ordersError) && (
                <button
                  onClick={() => {
                    const newState = !isOrderSummaryMinimized;
                    setIsOrderSummaryMinimized(newState);
                    try {
                      localStorage.setItem("bar-os:order-summary-minimized", newState.toString());
                    } catch {
                      // Ignore storage errors
                    }
                  }}
                  className="p-2 rounded-lg bg-white dark:bg-green-900 border border-green-200 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-800 transition-colors focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
                  title={isOrderSummaryMinimized ? "Show order details" : "Minimize order tracker"}
                  aria-label={isOrderSummaryMinimized ? "Expand order tracker" : "Collapse order tracker"}
                >
                  {isOrderSummaryMinimized ? (
                    <ChevronDown className="h-4 w-4 text-green-600 dark:text-green-400" />
                  ) : (
                    <ChevronUp className="h-4 w-4 text-green-600 dark:text-green-400" />
                  )}
                </button>
              )}
            </div>
          </div>
          )}

          {/* Minimized Order Summary */}
          {isOrderSummaryMinimized && guestOrders.length > 0 && (
            <div className="space-y-2 animate-in fade-in-0 duration-200 mb-6">
              {guestOrders.slice(0, 3).map((order) => (
                <div key={order.id} className="flex items-center justify-between p-3 bg-white dark:bg-green-900 rounded-lg border border-green-200 dark:border-green-700">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${
                      order.status === 'new' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' :
                      order.status === 'preparing' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200' :
                      order.status === 'served' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                      'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                    }`}>
                      {order.status === 'new' && <div className="h-1.5 w-1.5 bg-blue-500 rounded-full animate-pulse"></div>}
                      {order.status === 'preparing' && <div className="h-1.5 w-1.5 bg-orange-500 rounded-full animate-pulse"></div>}
                      {order.status === 'served' && <CheckCircle className="h-3 w-3" />}
                      {order.status === 'new' ? 'ORDERED' :
                       order.status === 'preparing' ? 'PREPARING' :
                       order.status === 'served' ? 'READY' : 'CANCELLED'}
                    </div>
                    <span className="text-sm font-medium text-green-900 dark:text-green-100 truncate">
                      {order.items.length} item{order.items.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <span className="text-xs text-green-600 dark:text-green-400">
                      {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="text-sm font-semibold text-green-900 dark:text-green-100">
                      {formatPrice(order.total)}
                    </span>
                  </div>
                </div>
              ))}
              {guestOrders.length > 3 && (
                <button
                  onClick={() => setIsOrderSummaryMinimized(false)}
                  className="w-full p-2 text-sm text-green-700 dark:text-green-300 hover:text-green-900 dark:hover:text-green-100 transition-colors"
                >
                  +{guestOrders.length - 3} more order{guestOrders.length - 3 !== 1 ? 's' : ''}
                </button>
              )}
            </div>
          )}

          {/* Full Order Details (when not minimized) */}
          {!isOrderSummaryMinimized && (
            <div className="animate-in fade-in-0 duration-200">
              {ordersLoading && (
                <div className="mb-4 flex items-center gap-2 text-green-600 dark:text-green-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm">Loading your orders...</span>
                </div>
              )}

              {ordersError && (
                <div className="mb-4 p-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg">
                  <p className="text-sm text-red-700 dark:text-red-300">
                    {ordersError}
                  </p>
                </div>
              )}

              {guestOrders.length > 0 && (
                <div className="mb-4">
                  <h4 className="text-sm font-semibold text-green-800 dark:text-green-200 mb-3 uppercase tracking-wide">
                    LIVE ORDER TRACKER
                  </h4>
                  {guestOrders.map((order) => (
                    <div key={order.id} className="mb-3 last:mb-0">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium text-green-900 dark:text-green-100">
                          {order.items.map(item => `${item.quantity}× ${item.name}`).join(', ')}
                        </p>
                        <p className="text-xs text-green-600 dark:text-green-400">
                          {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                          order.status === 'new' ? 'bg-green-600 text-white' : 'bg-green-200 text-green-800 dark:bg-green-800 dark:text-green-200'
                        }`}>
                          <CheckCircle className="h-3 w-3" />
                          Sent
                        </div>

                        <div className="flex-1 h-px bg-green-200 dark:bg-green-700"></div>

                        <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                          order.status === 'preparing' ? 'bg-orange-500 text-white' :
                          order.status === 'served' ? 'bg-green-200 text-green-800 dark:bg-green-800 dark:text-green-200' :
                          'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                        }`}>
                          <ChefHat className="h-3 w-3" />
                          Preparing
                        </div>

                        <div className="flex-1 h-px bg-green-200 dark:bg-green-700"></div>

                        <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                          order.status === 'served' ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
                        }`}>
                          <CheckCircle className="h-3 w-3" />
                          Served
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {guestOrders.length > 0 && (
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-green-800 dark:text-green-200 uppercase tracking-wide">
                      🍺 LIVE ITEM STATUS
                    </h4>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
                      <p className="text-xs text-green-600 dark:text-green-400">live updates</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                      {guestOrders.flatMap(order =>
                        order.items.map((item, idx) => {
                          const isRoomCharge = item.drinkId?.startsWith('svc-charge-room');
                          return (
                          <div key={`${order.id}-${idx}`} className="flex items-center justify-between p-3 bg-white dark:bg-green-900 rounded-lg border border-green-200 dark:border-green-700">
                            <div className="flex items-center gap-3">
                              {isRoomCharge && <Bed className="h-4 w-4 text-blue-500" />}
                              <span className="text-sm font-medium text-green-900 dark:text-green-100">
                                {item.quantity}× {item.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {isRoomCharge && (
                                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950 rounded">
                                  Room
                                </span>
                              )}
                              <div className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${
                                order.status === 'new' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' :
                                order.status === 'preparing' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200' :
                                order.status === 'served' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                                'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                              }`}>
                                {order.status === 'new' && <div className="h-1.5 w-1.5 bg-blue-500 rounded-full animate-pulse"></div>}
                                {order.status === 'preparing' && <div className="h-1.5 w-1.5 bg-orange-500 rounded-full animate-pulse"></div>}
                                {order.status === 'served' && <CheckCircle className="h-3 w-3" />}
                                {order.status === 'new' ? '📋 ORDERED' :
                                 order.status === 'preparing' ? '👨‍🍳 PREPARING' :
                                 order.status === 'served' ? '✅ READY' : 'CANCELLED'}
                              </div>
                            </div>
                          </div>
                          );
                        })
                      )}
                  </div>

                  <button className="w-full mt-3 p-2 text-sm text-green-700 dark:text-green-300 hover:text-green-900 dark:hover:text-green-100 transition-colors">
                    📋 See every item on my tab ({guestOrders.reduce((sum, order) => sum + order.items.length, 0)})
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Service Buttons */}
          <div className="grid grid-cols-4 gap-2 mb-4">
            <button
              onClick={handleCallWaiter}
              className="flex flex-col items-center gap-1 p-3 bg-white dark:bg-green-900 rounded-lg border border-green-200 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-800 transition-colors"
            >
              <BellRing className="h-5 w-5 text-orange-500" />
              <span className="text-xs font-medium text-green-900 dark:text-green-100">Call waiter</span>
            </button>

            <button
              onClick={handleRequestWater}
              className="flex flex-col items-center gap-1 p-3 bg-white dark:bg-green-900 rounded-lg border border-green-200 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-800 transition-colors"
            >
              <Droplet className="h-5 w-5 text-blue-500" />
              <span className="text-xs font-medium text-green-900 dark:text-green-100">Water</span>
            </button>

            <button
              onClick={handleSplitBill}
              className="flex flex-col items-center gap-1 p-3 bg-white dark:bg-green-900 rounded-lg border border-green-200 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-800 transition-colors"
            >
              <Receipt className="h-5 w-5 text-purple-500" />
              <span className="text-xs font-medium text-green-900 dark:text-green-100">Split bill</span>
            </button>

            <button
              onClick={promptDaysForBill}
              className="flex flex-col items-center gap-1 p-3 bg-white dark:bg-green-900 rounded-lg border border-green-200 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-800 transition-colors"
            >
              <Receipt className="h-5 w-5 text-green-500" />
              <span className="text-xs font-medium text-green-900 dark:text-green-100">Get bill</span>
            </button>
          </div>

          {/* Active Service Requests */}
          {serviceRequests.filter(r => !r.resolved).length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-semibold text-green-800 dark:text-green-200 mb-3 uppercase tracking-wide">
                🔔 YOUR REQUESTS
              </h4>
              <div className="space-y-2">
                {serviceRequests.filter(r => !r.resolved).map((request) => (
                  <div key={request.id} className="flex items-center justify-between p-3 bg-white dark:bg-green-900 rounded-lg border border-green-200 dark:border-green-700">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1">
                        {request.type === 'waiter' && <BellRing className="h-4 w-4 text-orange-500" />}
                        {request.type === 'water' && <Droplet className="h-4 w-4 text-blue-500" />}
                        {request.type === 'bill' && <Receipt className="h-4 w-4 text-green-500" />}
                        <span className="text-sm font-medium text-green-900 dark:text-green-100 capitalize">
                          {request.type === 'waiter' ? 'Waiter called' :
                           request.type === 'water' ? (
                             request.note?.match(/(\d+) bottle/) ?
                               request.note.replace('Customer requested ', '').replace(' of water', '') :
                               'Water requested'
                           ) :
                           request.split ? 'Split bill requested' : 'Bill requested'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-green-600 dark:text-green-400">
                        {new Date(request.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                        request.acknowledgedAt
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                          : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                      }`}>
                        {request.acknowledgedAt ? '👀 Seen' : '⏳ Pending'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Move Tab Action */}
          <button
            onClick={handleMoveTab}
            className="w-full p-2 text-sm text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-200 transition-colors flex items-center justify-center gap-2"
          >
            <ArrowRightLeft className="h-4 w-4" />
            I changed rooms — move my tab to another room
          </button>

          {/* Check Out Action */}
          {activeTab && (
            <button
              onClick={promptDaysForCheckout}
              className="w-full p-2.5 text-sm font-semibold text-white bg-green-600 hover:bg-green-700 dark:bg-green-500 dark:hover:bg-green-600 transition-colors rounded-lg flex items-center justify-center gap-2 mt-2"
            >
              <Receipt className="h-4 w-4" />
              Check out — close my tab
            </button>
          )}

        </Card>

        {/* Search and Filter */}
        <div className="space-y-4 mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search drinks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {categories.map((category) => (
              <Button
                key={category}
                variant={selectedCategory === category ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCategory(category)}
                className="whitespace-nowrap"
              >
                {category}
              </Button>
            ))}
          </div>
        </div>

        {/* Menu Items */}
        {filteredDrinks.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">
              {searchQuery || selectedCategory !== "All"
                ? "No drinks match your search criteria."
                : "No menu items available at the moment."
              }
            </p>
          </Card>
        ) : (
          <div className="space-y-2">
            {filteredDrinks.map((drink) => (
              <div
                key={drink.id}
                className="group flex items-center gap-3 p-3 rounded-lg bg-card/30 hover:bg-card/60 border border-border/30 hover:border-border/60 transition-all duration-200 hover:shadow-sm"
              >
                <div className="text-2xl flex-shrink-0">
                  {drink.image || "🍺"}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h3 className="font-medium text-foreground text-base truncate">
                      {drink.name}
                    </h3>
                    {(drink.price > 15000 || drink.category === 'Cocktails' || drink.category === 'Spirits') && (
                      <Badge
                        variant="secondary"
                        className="bg-orange-100 text-orange-700 dark:bg-orange-900/50 dark:text-orange-300 text-[10px] font-medium px-1.5 py-0.5 h-4"
                      >
                        POPULAR
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-1 mb-1">
                    {drink.description || "Refreshing beverage"}
                  </p>

                  <div className="flex items-center gap-1">
                    <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                      {formatPrice(drink.price)}
                    </span>
                  </div>
                </div>

                <Button
                  size="sm"
                  onClick={() => setSelectedDrink(drink)}
                  className="flex-shrink-0 h-8 w-8 rounded-full p-0 bg-primary hover:bg-primary/90 transition-colors opacity-60 group-hover:opacity-100"
                  title={`Add ${drink.name} to cart`}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Cart Footer */}
      <LoyaltyPhonePrompt
        open={showLoyaltyPhonePrompt}
        defaultValue={tenant?.id && guestId ? getLoyaltyPhone(tenant.id, guestId) : ""}
        onSave={handleSaveLoyaltyPhone}
        onSkip={handleSkipLoyaltyPhone}
      />

      {cart.length > 0 && (
        <div
          className="fixed bottom-0 left-0 right-0 z-30 flex max-h-[min(55vh,26rem)] flex-col border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-8px_30px_rgba(0,0,0,0.08)] backdrop-blur-md"
          role="region"
          aria-label="Shopping cart"
        >
          <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col gap-2 px-4 pt-3 pb-3">
            <div className="flex items-center justify-between shrink-0 gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-foreground text-sm sm:text-base truncate">
                  {cartItemCount} item{cartItemCount !== 1 ? "s" : ""} • {formatPrice(cartTotal)}
                </p>
                <p className="text-xs text-muted-foreground">{seatLabel}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={clearCart}
                disabled={isPlacingOrder}
                className="shrink-0"
              >
                Clear
              </Button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain space-y-2 pr-1 -mr-1">
              {cart.map((item, index) => (
                <div
                  key={`${item.drink.id}-${item.notes ?? ""}-${index}`}
                  className="text-sm bg-muted/50 rounded-lg p-2 shrink-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{item.drink.name}</p>
                      {item.notes && (
                        <p className="text-xs text-blue-600 dark:text-blue-400 truncate mt-0.5">
                          <span className="font-medium">Special:</span> {item.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0"
                          disabled={isPlacingOrder}
                          onClick={() => updateCartItem(index, item.quantity - 1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="text-xs font-medium min-w-[20px] text-center">{item.quantity}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0"
                          disabled={isPlacingOrder}
                          onClick={() => updateCartItem(index, item.quantity + 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <span className="text-xs font-medium min-w-[60px] text-right tabular-nums">
                        {formatPrice(item.drink.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {roomNightlyPrice > 0 && !roomChargeRecordedRef.current && (
              <div className="flex items-center justify-between text-xs text-blue-600 dark:text-blue-400 px-1 shrink-0">
                <span className="flex items-center gap-1">
                  <Bed className="h-3 w-3" />
                  Room charge ({numberOfDays} night{numberOfDays !== 1 ? 's' : ''})
                </span>
                <span className="font-medium">{formatPrice(roomTotalCharge)}</span>
              </div>
            )}

            <Button
              onClick={() => void submitOrderRun()}
              disabled={isPlacingOrder || cart.length === 0 || !orderingSettings.allowSelfService}
              className="w-full h-12 text-base gap-2 shrink-0"
            >
              {isPlacingOrder ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Placing order…
                </>
              ) : (
                <>
                  <Receipt className="h-4 w-4" />
                  Place order • {formatPrice(cartTotal + (roomNightlyPrice > 0 && !roomChargeRecordedRef.current ? roomTotalCharge : 0))}
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Days Confirmation Modal */}
      {showDaysModal && (
        <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => { setShowDaysModal(false); setDaysAction(null); }}>
          <Card className="w-full max-w-sm p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 dark:bg-blue-900 p-2">
                <CalendarDays className="h-5 w-5 text-blue-600 dark:text-blue-300" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">Confirm your stay</h2>
                <p className="text-sm text-muted-foreground">
                  How many days are you staying in this room?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => saveNumberOfDays(Math.max(1, numberOfDays - 1))}
                className="p-2 rounded-full border border-border hover:bg-muted transition-colors"
                disabled={numberOfDays <= 1}
              >
                <Minus className="h-5 w-5" />
              </button>
              <span className="text-3xl font-bold text-foreground tabular-nums min-w-[60px] text-center">
                {numberOfDays}
              </span>
              <button
                onClick={() => saveNumberOfDays(Math.min(30, numberOfDays + 1))}
                className="p-2 rounded-full border border-border hover:bg-muted transition-colors"
                disabled={numberOfDays >= 30}
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-center text-muted-foreground">
                {numberOfDays} day{numberOfDays !== 1 ? 's' : ''}
            </p>

            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => { setShowDaysModal(false); setDaysAction(null); }}>
                Cancel
              </Button>
              <Button onClick={() => void handleDaysConfirmed()}>
                {daysAction === "checkout" ? "Check out" : "Request bill"}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Add Item Sheet */}
      {selectedDrink && (
        <AddItemSheet
          drink={selectedDrink}
          formatPrice={formatPrice}
          onClose={() => setSelectedDrink(null)}
          onAdd={(qty, notes) => addToCart(selectedDrink, qty, notes)}
        />
      )}

      {/* Split Bill Modal */}
      <SplitBillModal
        open={showSplitBillModal}
        onClose={() => setShowSplitBillModal(false)}
        orders={guestOrders}
        formatPrice={formatPrice}
        partySize={1}
        onRequestBill={handleSplitBillRequest}
      />

      {/* Water Request Modal */}
      <WaterRequestModal
        open={showWaterModal}
        onClose={() => setShowWaterModal(false)}
        onRequest={handleWaterRequest}
      />

      {/* Move Room Modal */}
      <MoveRoomPickerDialog
        open={showMoveTabModal}
        onClose={() => setShowMoveTabModal(false)}
        onSelectRoom={handleMoveTabConfirmRoom}
        rooms={availableRooms || []}
        currentRoomId={roomId}
        fromRoomLabel={`Room ${room?.number ?? ""}`}
        fromLetter={movePickerLetter}
        isSubmitting={isMovingTab}
      />
    </div>
  );
}
