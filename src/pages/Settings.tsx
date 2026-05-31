import { useBar } from "@/context/BarContext";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useTheme } from "@/hooks/use-theme";
import { printThermalTicket } from "@/lib/print-thermal";
import { Printer, Receipt, Sparkles, Crown, MapPin, Plus, X, Clock, Lock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useState, ReactNode, useCallback, useEffect } from "react";
import { useTables } from "@/hooks/use-tables";
import { DrinksService } from "@/services/drinks";
import { useTenant } from "@/context/TenantContext";
import { DEFAULT_ORDERING_SETTINGS } from "@/lib/venue-profile-mapper";
import { useSubscription } from "@/context/SubscriptionContext";
import { Link } from "react-router-dom";
import { UpgradePrompt } from "@/components/billing/UpgradePrompt";
import MTNMoMoSettings from "@/components/settings/MTNMoMoSettings";
import AirtelMoneySettings from "@/components/settings/AirtelMoneySettings";

function PremiumGate({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  if (enabled) return <>{children}</>;
  return (
    <div className="relative">
      <div className="pointer-events-none opacity-40 select-none">{children}</div>
      <Link
        to="/billing"
        className="absolute inset-0 flex items-center justify-center bg-card/40 backdrop-blur-[1px] rounded-lg border border-dashed border-primary/40 hover:bg-card/60 transition-colors"
      >
        <span className="text-xs font-semibold text-primary flex items-center gap-1.5 bg-card px-3 py-1.5 rounded-full border border-primary/40 shadow">
          <Lock className="h-3 w-3" /> Upgrade to Premium to unlock
        </span>
      </Link>
    </div>
  );
}

export default function Settings() {
  const {
    venueName, setVenueName, currency,
    venueProfile, venueProfileLoading, updateVenueProfile, saveVenueProfile, formatPrice,
  } = useBar();
  const { currentTenant, isManager, isSuperAdmin } = useTenant();
  const { theme, toggle } = useTheme();
  const { hasFeature } = useSubscription();
  const [saving, setSaving] = useState(false);

  const ordering = venueProfile.orderingSettings ?? DEFAULT_ORDERING_SETTINGS;
  const patchOrdering = (patch: Partial<typeof ordering>) =>
    updateVenueProfile({ orderingSettings: { ...ordering, ...patch } });

  const handleSave = useCallback(async () => {
    if (!currentTenant) {
      toast.error("Select a business first");
      return;
    }
    setSaving(true);
    try {
      await saveVenueProfile();
      toast.success("Settings saved — customers and receipts will use these values");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }, [currentTenant, saveVenueProfile]);
  const canHappy = hasFeature("happy_hour");
  const canCover = hasFeature("cover_minspend");
  const canTiers = hasFeature("membership_tiers");

  const previewBill = () => {
    printThermalTicket({
      venue: venueProfile,
      tab: {
        id: "tab-preview",
        tableId: "t5",
        tableNumber: 5,
        openedAt: new Date(Date.now() - 75 * 60_000).toISOString(),
        partySize: 3,
        letter: "A",
      },
      tabOrders: [
        {
          id: "o-prev1",
          tabId: "tab-preview",
          tableId: "t5",
          tableNumber: 5,
          status: "served",
          createdAt: new Date(Date.now() - 70 * 60_000).toISOString(),
          updatedAt: new Date().toISOString(),
          total: 0,
          items: [
            { drinkId: "d1", name: "Mojito", price: 18000, quantity: 2 },
            { drinkId: "d2", name: "Margarita", price: 20000, quantity: 1, notes: "no salt" },
            { drinkId: "d20", name: "Chicken Wings", price: 18000, quantity: 1 },
          ],
        },
        {
          id: "o-prev2",
          tabId: "tab-preview",
          tableId: "t5",
          tableNumber: 5,
          status: "served",
          createdAt: new Date(Date.now() - 30 * 60_000).toISOString(),
          updatedAt: new Date().toISOString(),
          total: 0,
          items: [
            { drinkId: "d5", name: "Nile Special", price: 7000, quantity: 4 },
          ],
        },
      ],
      formatPrice,
      variant: "bill",
      serverName: "Sarah",
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground">Venue, receipts, taxes and preferences</p>
      </div>

      {isSuperAdmin && (
        <div className="space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Subscription payments (Mobile Money)</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Configure API credentials used when venues pay for Basic or Premium via MTN or Airtel. Required before Mobile Money billing works.
            </p>
          </div>
          <MTNMoMoSettings />
          <AirtelMoneySettings />
        </div>
      )}

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-foreground">Venue identity</h2>
        <div>
          <Label className="text-xs text-muted-foreground">Venue name</Label>
          <Input value={venueName} onChange={(e) => setVenueName(e.target.value)} />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Tagline (printed under name)</Label>
          <Input
            value={venueProfile.tagline ?? ""}
            placeholder="Cocktail Bar & Lounge"
            onChange={(e) => updateVenueProfile({ tagline: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">Address</Label>
            <Input
              value={venueProfile.address ?? ""}
              placeholder="Plot 12, Kampala Rd"
              onChange={(e) => updateVenueProfile({ address: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Phone</Label>
            <Input
              value={venueProfile.phone ?? ""}
              placeholder="+256 700 000 000"
              onChange={(e) => updateVenueProfile({ phone: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Tax ID / TIN</Label>
            <Input
              value={venueProfile.taxId ?? ""}
              placeholder="1000123456"
              onChange={(e) => updateVenueProfile({ taxId: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Currency</Label>
            <Input value={`${currency.symbol} ${currency.code} · ${currency.name}`} disabled />
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Receipts &amp; bills</h2>
          <Button size="sm" variant="outline" onClick={previewBill}>
            <Printer className="h-3.5 w-3.5 mr-1.5" /> Print sample bill
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">VAT / Tax %</Label>
            <Input
              type="number"
              min={0}
              max={50}
              value={venueProfile.taxRate ?? 0}
              onChange={(e) => updateVenueProfile({ taxRate: Number(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Service charge %</Label>
            <Input
              type="number"
              min={0}
              max={50}
              value={venueProfile.serviceCharge ?? 0}
              onChange={(e) => updateVenueProfile({ serviceCharge: Number(e.target.value) || 0 })}
            />
          </div>
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Suggested tip percentages (comma separated)</Label>
          <Input
            value={(venueProfile.suggestedTips ?? []).join(", ")}
            placeholder="10, 15, 20"
            onChange={(e) =>
              updateVenueProfile({
                suggestedTips: e.target.value
                  .split(",")
                  .map((s) => Number(s.trim()))
                  .filter((n) => !isNaN(n) && n > 0),
              })
            }
          />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Receipt footer</Label>
          <Textarea
            rows={2}
            value={venueProfile.footer ?? ""}
            placeholder="Thank you — follow @ourbar · WiFi: BarGuest"
            onChange={(e) => updateVenueProfile({ footer: e.target.value })}
          />
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-foreground">Print 18+ alcohol responsibility notice</p>
            <p className="text-xs text-muted-foreground">Adds a "drink responsibly" line to bills &amp; receipts</p>
          </div>
          <Switch
            checked={!!venueProfile.alcoholNotice}
            onCheckedChange={(v) => updateVenueProfile({ alcoholNotice: v })}
          />
        </div>
        <div className="flex items-start gap-2 rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">
          <Receipt className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            Receipts print on standard 80mm thermal paper (ESC/POS compatible). Use any system thermal printer
            via your browser's print driver — Star, Epson, Xprinter and similar are all supported.
          </span>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-foreground">Chargeable quick-requests</h2>
        <p className="text-xs text-muted-foreground -mt-2">
          Set a price &gt; 0 to automatically add the item to the customer's tab when they tap the button. Leave at 0 to keep it free.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">Bottled water price ({currency.code})</Label>
            <Input
              type="number"
              min={0}
              value={venueProfile.waterPrice ?? 0}
              onChange={(e) => updateVenueProfile({ waterPrice: Math.max(0, Number(e.target.value) || 0) })}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Water item label (on receipt)</Label>
            <Input
              value={venueProfile.waterLabel ?? ""}
              placeholder="Bottled water (500ml)"
              onChange={(e) => updateVenueProfile({ waterLabel: e.target.value })}
            />
          </div>
        </div>
      </Card>

      {/* ───────── Premium: Happy Hour ───────── */}
      <PremiumGate enabled={canHappy}>
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-warning" />
            <h2 className="text-sm font-semibold text-foreground">Happy Hour</h2>
            <span className="text-[10px] uppercase font-bold text-warning bg-warning/10 px-1.5 py-0.5 rounded">Premium</span>
          </div>
          <Switch
            checked={!!venueProfile.happyHour?.enabled}
            onCheckedChange={(v) => updateVenueProfile({
              happyHour: { ...(venueProfile.happyHour ?? { startHour: 17, endHour: 19, discountPercent: 20, enabled: false }), enabled: v }
            })}
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">Start hour (0-23)</Label>
            <Input type="number" min={0} max={23}
              value={venueProfile.happyHour?.startHour ?? 17}
              onChange={(e) => updateVenueProfile({ happyHour: { ...(venueProfile.happyHour ?? { enabled: false, endHour: 19, discountPercent: 20 }), startHour: Math.min(23, Math.max(0, +e.target.value || 0)) } })} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">End hour (0-23)</Label>
            <Input type="number" min={0} max={23}
              value={venueProfile.happyHour?.endHour ?? 19}
              onChange={(e) => updateVenueProfile({ happyHour: { ...(venueProfile.happyHour ?? { enabled: false, startHour: 17, discountPercent: 20 }), endHour: Math.min(23, Math.max(0, +e.target.value || 0)) } })} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Discount %</Label>
            <Input type="number" min={0} max={80}
              value={venueProfile.happyHour?.discountPercent ?? 20}
              onChange={(e) => updateVenueProfile({ happyHour: { ...(venueProfile.happyHour ?? { enabled: false, startHour: 17, endHour: 19 }), discountPercent: Math.min(80, Math.max(0, +e.target.value || 0)) } })} />
          </div>
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Label (printed on bill)</Label>
          <Input
            value={venueProfile.happyHour?.label ?? ""}
            placeholder="Sunset Hour · Ladies Night"
            onChange={(e) => updateVenueProfile({ happyHour: { ...(venueProfile.happyHour ?? { enabled: false, startHour: 17, endHour: 19, discountPercent: 20 }), label: e.target.value } })}
          />
        </div>
        <p className="text-[11px] text-muted-foreground flex items-center gap-1">
          <Clock className="h-3 w-3" /> Status: {(() => {
            const hh = venueProfile.happyHour;
            if (!hh?.enabled) return "off";
            const h = new Date().getHours();
            const inWindow = hh.startHour < hh.endHour
              ? h >= hh.startHour && h < hh.endHour
              : h >= hh.startHour || h < hh.endHour;
            return inWindow ? `🔥 ACTIVE — ${hh.discountPercent}% off` : `scheduled (${hh.startHour}:00 → ${hh.endHour}:00)`;
          })()}
        </p>
      </Card>
      </PremiumGate>

      {/* ───────── Premium: Cover & minimum spend ───────── */}
      <PremiumGate enabled={canCover}>
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Crown className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Cover charge & minimum spend</h2>
          <span className="text-[10px] uppercase font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">Premium</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">Cover per guest ({currency.code})</Label>
            <Input type="number" min={0}
              value={venueProfile.coverCharge ?? 0}
              onChange={(e) => updateVenueProfile({ coverCharge: Math.max(0, +e.target.value || 0) })} />
            <p className="text-[10px] text-muted-foreground mt-1">Auto-added to every bill (party size × cover).</p>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Min spend per guest ({currency.code})</Label>
            <Input type="number" min={0}
              value={venueProfile.minSpendPerGuest ?? 0}
              onChange={(e) => updateVenueProfile({ minSpendPerGuest: Math.max(0, +e.target.value || 0) })} />
            <p className="text-[10px] text-muted-foreground mt-1">Bill tops up if guests under-order.</p>
          </div>
        </div>
      </Card>
      </PremiumGate>

      <PremiumGate enabled={canTiers}><MembershipTiersEditor /></PremiumGate>
      <PremiumGate enabled={canTiers}><LoyaltyProgramEditor /></PremiumGate>
      <CustomZonesEditor />

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-foreground">Appearance</h2>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-foreground">Dark mode</p>
            <p className="text-xs text-muted-foreground">Easier on the eyes during evening shifts</p>
          </div>
          <Switch checked={theme === "dark"} onCheckedChange={toggle} />
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-foreground">Customer ordering</h2>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-foreground">Allow self-service ordering</p>
            <p className="text-xs text-muted-foreground">Customers can place orders directly from the QR menu</p>
          </div>
          <Switch
            checked={ordering.allowSelfService}
            onCheckedChange={(v) => patchOrdering({ allowSelfService: v })}
          />
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-foreground">Require staff confirmation</p>
            <p className="text-xs text-muted-foreground">Orders appear as NEW on the staff board until marked preparing</p>
          </div>
          <Switch
            checked={ordering.requireStaffConfirmation}
            onCheckedChange={(v) => patchOrdering({ requireStaffConfirmation: v })}
          />
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-foreground">Show running tab to customers</p>
            <p className="text-xs text-muted-foreground">Display total spent so far on the customer phone</p>
          </div>
          <Switch
            checked={ordering.showRunningTabToCustomer}
            onCheckedChange={(v) => patchOrdering({ showRunningTabToCustomer: v })}
          />
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-foreground">Mobile money (QR print)</h2>
        <p className="text-xs text-muted-foreground -mt-2">
          Shown on printed table QR cards so guests can pay after their bill.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">MTN Mobile Money</Label>
            <Input
              value={venueProfile.mtnMerchantCode ?? ""}
              placeholder="Merchant / till number"
              onChange={(e) => updateVenueProfile({ mtnMerchantCode: e.target.value })}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Airtel Money</Label>
            <Input
              value={venueProfile.airtelMerchantCode ?? ""}
              placeholder="Merchant / till number"
              onChange={(e) => updateVenueProfile({ airtelMerchantCode: e.target.value })}
            />
          </div>
        </div>
      </Card>

      <div className="flex justify-end gap-2">
        {venueProfileLoading && (
          <span className="text-xs text-muted-foreground self-center flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" /> Loading…
          </span>
        )}
        <Button onClick={() => void handleSave()} disabled={saving || venueProfileLoading || !currentTenant}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…
            </>
          ) : (
            "Save changes"
          )}
        </Button>
      </div>
    </div>
  );
}

/* ───────── Membership tiers editor ───────── */
function MembershipTiersEditor() {
  const { venueProfile, updateVenueProfile } = useBar();
  const tiers = venueProfile.membershipTiers ?? [];
  const [draftName, setDraftName] = useState("");
  const [draftPct, setDraftPct] = useState(10);

  const updateTier = (id: string, patch: Partial<{ name: string; discountPercent: number; color: string }>) =>
    updateVenueProfile({ membershipTiers: tiers.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const removeTier = (id: string) =>
    updateVenueProfile({ membershipTiers: tiers.filter((t) => t.id !== id) });
  const addTier = () => {
    if (!draftName.trim()) return;
    updateVenueProfile({
      membershipTiers: [
        ...tiers,
        { id: `m${Date.now()}`, name: draftName.trim(), discountPercent: Math.max(0, Math.min(80, draftPct || 0)) },
      ],
    });
    setDraftName(""); setDraftPct(10);
    toast.success(`Added ${draftName.trim()} tier`);
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Crown className="h-4 w-4 text-warning" />
        <h2 className="text-sm font-semibold text-foreground">Membership / loyalty tiers</h2>
        <span className="text-[10px] uppercase font-bold text-warning bg-warning/10 px-1.5 py-0.5 rounded">Premium</span>
      </div>
      <p className="text-xs text-muted-foreground -mt-2">
        Apply a tier to a tab at checkout for an automatic % discount. Great for VIPs and repeat regulars.
      </p>

      <div className="space-y-2">
        {tiers.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-3 rounded-lg border border-dashed border-border">
            No tiers yet. Add one below.
          </p>
        )}
        {tiers.map((t) => (
          <div key={t.id} className="flex items-center gap-2 p-2 rounded-lg border border-border bg-muted/30">
            <Input className="flex-1 h-8 text-sm" value={t.name} onChange={(e) => updateTier(t.id, { name: e.target.value })} />
            <Input className="w-20 h-8 text-sm" type="number" min={0} max={80}
              value={t.discountPercent}
              onChange={(e) => updateTier(t.id, { discountPercent: Math.max(0, Math.min(80, +e.target.value || 0)) })} />
            <span className="text-xs text-muted-foreground">% off</span>
            <button onClick={() => removeTier(t.id)} className="p-1 rounded hover:bg-destructive/15 text-destructive">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_5rem_auto] gap-2 pt-1">
        <Input placeholder="Tier name (e.g. Platinum)" value={draftName} onChange={(e) => setDraftName(e.target.value)} />
        <Input type="number" min={0} max={80} value={draftPct} onChange={(e) => setDraftPct(+e.target.value || 0)} />
        <Button onClick={addTier} disabled={!draftName.trim()}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add
        </Button>
      </div>
    </Card>
  );
}

/* ───────── Custom zones editor ───────── */
function CustomZonesEditor() {
  const { venueProfile, updateVenueProfile } = useBar();
  const { tables } = useTables();
  const { withinLimit } = useSubscription();
  const customZones = venueProfile.customZones ?? [];
  const allZones = Array.from(new Set<string>([...customZones, ...tables.map((t) => t.zone)]));
  const [draft, setDraft] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);

  const add = () => {
    const z = draft.trim();
    if (!z || allZones.includes(z)) { setDraft(""); return; }
    if (!withinLimit("zones", allZones.length)) {
      setShowUpgrade(true);
      return;
    }
    updateVenueProfile({ customZones: [...customZones, z] });
    setDraft("");
    toast.success(`Zone "${z}" added`);
  };
  const remove = (z: string) => {
    const inUse = tables.some((t) => t.zone === z);
    if (inUse) { toast.error(`"${z}" has tables assigned. Move them first.`); return; }
    updateVenueProfile({ customZones: customZones.filter((x) => x !== z) });
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <MapPin className="h-4 w-4 text-success" />
        <h2 className="text-sm font-semibold text-foreground">Zones / areas</h2>
      </div>
      <p className="text-xs text-muted-foreground -mt-2">
        Add custom areas like Rooftop, Garden, Lounge or Smoking. They appear when adding a new table.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {allZones.map((z) => {
          const isCustom = customZones.includes(z);
          const count = tables.filter((t) => t.zone === z).length;
          return (
            <span key={z} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border bg-muted/30 text-xs">
              <MapPin className="h-3 w-3 text-muted-foreground" />
              {z}
              <span className="text-[10px] text-muted-foreground">· {count}</span>
              {isCustom && (
                <button onClick={() => remove(z)} className="ml-1 hover:text-destructive">
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          );
        })}
      </div>
      <div className="flex gap-2">
        <Input placeholder="New zone name…" value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()} />
        <Button onClick={add} disabled={!draft.trim()}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add zone
        </Button>
      </div>
      <UpgradePrompt
        open={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        attemptedAction="add more zones"
        limit="zones"
      />
    </Card>
  );
}

/* ───────── Loyalty program editor (custom per-venue) ───────── */
function LoyaltyProgramEditor() {
  const { venueProfile, updateVenueProfile, currency } = useBar();
  const { currentTenant } = useTenant();
  const [menuCategories, setMenuCategories] = useState<string[]>([]);

  useEffect(() => {
    if (!currentTenant?.id) return;
    void DrinksService.getDrinks(currentTenant.id).then((drinks) => {
      setMenuCategories(Array.from(new Set(drinks.map((d) => d.category))));
    });
  }, [currentTenant?.id]);

  const loyalty = venueProfile.loyalty ?? {
    enabled: false,
    programName: "Loyalty Club",
    baseCurrencyPerPoint: 1000,
    earnRules: [],
    redeemValuePerPoint: 100,
    minRedeemPoints: 50,
    rewardTiers: [],
  };
  const patch = (p: Partial<typeof loyalty>) => updateVenueProfile({ loyalty: { ...loyalty, ...p } });

  const categories = menuCategories;

  const addRule = () => patch({
    earnRules: [
      ...loyalty.earnRules,
      { id: `r${Date.now()}`, name: "New rule", currencyPerPoint: loyalty.baseCurrencyPerPoint, multiplier: 1, enabled: true },
    ],
  });
  const updRule = (id: string, p: Partial<typeof loyalty.earnRules[number]>) =>
    patch({ earnRules: loyalty.earnRules.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  const rmRule = (id: string) => patch({ earnRules: loyalty.earnRules.filter((r) => r.id !== id) });

  const addTier = () => patch({
    rewardTiers: [
      ...loyalty.rewardTiers,
      { id: `t${Date.now()}`, pointsRequired: 100, reward: "New reward" },
    ],
  });
  const updTier = (id: string, p: Partial<typeof loyalty.rewardTiers[number]>) =>
    patch({ rewardTiers: loyalty.rewardTiers.map((t) => (t.id === id ? { ...t, ...p } : t)) });
  const rmTier = (id: string) => patch({ rewardTiers: loyalty.rewardTiers.filter((t) => t.id !== id) });

  return (
    <Card className="p-5 space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-warning" />
          <h2 className="text-sm font-semibold text-foreground">Loyalty program</h2>
          <span className="text-[10px] uppercase font-bold text-warning bg-warning/10 px-1.5 py-0.5 rounded">Premium</span>
        </div>
        <Switch checked={loyalty.enabled} onCheckedChange={(v) => patch({ enabled: v })} />
      </div>
      <p className="text-xs text-muted-foreground -mt-3">
        Define your own earn rates, category bonuses, redemption value and reward ladder — like Toast, Square or Lightspeed POS.
      </p>

      {/* Program identity & base earn */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs text-muted-foreground">Program name</Label>
          <Input value={loyalty.programName ?? ""} onChange={(e) => patch({ programName: e.target.value })} placeholder="e.g. Sips Club" />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Base: {currency.code} per 1 point</Label>
          <Input type="number" min={1} value={loyalty.baseCurrencyPerPoint}
            onChange={(e) => patch({ baseCurrencyPerPoint: Math.max(1, +e.target.value || 1) })} />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Redeem: {currency.code} value per point</Label>
          <Input type="number" min={0} value={loyalty.redeemValuePerPoint}
            onChange={(e) => patch({ redeemValuePerPoint: Math.max(0, +e.target.value || 0) })} />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Minimum redeem points</Label>
          <Input type="number" min={0} value={loyalty.minRedeemPoints ?? 0}
            onChange={(e) => patch({ minRedeemPoints: Math.max(0, +e.target.value || 0) })} />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Sign-up bonus (pts)</Label>
          <Input type="number" min={0} value={loyalty.signupBonus ?? 0}
            onChange={(e) => patch({ signupBonus: Math.max(0, +e.target.value || 0) })} />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Birthday bonus (pts)</Label>
          <Input type="number" min={0} value={loyalty.birthdayBonus ?? 0}
            onChange={(e) => patch({ birthdayBonus: Math.max(0, +e.target.value || 0) })} />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Points expire after (days, 0 = never)</Label>
          <Input type="number" min={0} value={loyalty.expiryDays ?? 0}
            onChange={(e) => patch({ expiryDays: Math.max(0, +e.target.value || 0) })} />
        </div>
      </div>

      {/* Earn rules */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-foreground">Earn rules (per category / item)</h3>
          <Button size="sm" variant="outline" onClick={addRule}><Plus className="h-3 w-3 mr-1" /> Add rule</Button>
        </div>
        {loyalty.earnRules.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-3 rounded-lg border border-dashed border-border">
            No custom rules — base rate applies to all items.
          </p>
        )}
        {loyalty.earnRules.map((r) => (
          <div key={r.id} className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <Switch checked={r.enabled} onCheckedChange={(v) => updRule(r.id, { enabled: v })} />
              <Input className="flex-1 h-8 text-sm" value={r.name} onChange={(e) => updRule(r.id, { name: e.target.value })} />
              <button onClick={() => rmRule(r.id)} className="p-1 rounded hover:bg-destructive/15 text-destructive">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <div>
                <Label className="text-[10px] text-muted-foreground">Category</Label>
                <select
                  className="w-full h-8 text-sm rounded-md border border-input bg-background px-2"
                  value={r.category ?? ""}
                  onChange={(e) => updRule(r.id, { category: e.target.value || undefined })}
                >
                  <option value="">All</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">{currency.code} / point</Label>
                <Input className="h-8 text-sm" type="number" min={1} value={r.currencyPerPoint}
                  onChange={(e) => updRule(r.id, { currencyPerPoint: Math.max(1, +e.target.value || 1) })} />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">Multiplier</Label>
                <Input className="h-8 text-sm" type="number" step="0.5" min={0.5} value={r.multiplier ?? 1}
                  onChange={(e) => updRule(r.id, { multiplier: Math.max(0.5, +e.target.value || 1) })} />
              </div>
              <div className="grid grid-cols-2 gap-1">
                <div>
                  <Label className="text-[10px] text-muted-foreground">From hr</Label>
                  <Input className="h-8 text-sm" type="number" min={0} max={23}
                    value={r.startHour ?? ""}
                    onChange={(e) => updRule(r.id, { startHour: e.target.value === "" ? undefined : Math.min(23, Math.max(0, +e.target.value)) })} />
                </div>
                <div>
                  <Label className="text-[10px] text-muted-foreground">To hr</Label>
                  <Input className="h-8 text-sm" type="number" min={0} max={23}
                    value={r.endHour ?? ""}
                    onChange={(e) => updRule(r.id, { endHour: e.target.value === "" ? undefined : Math.min(23, Math.max(0, +e.target.value)) })} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Reward tiers */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-foreground">Reward ladder</h3>
          <Button size="sm" variant="outline" onClick={addTier}><Plus className="h-3 w-3 mr-1" /> Add reward</Button>
        </div>
        {loyalty.rewardTiers.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-3 rounded-lg border border-dashed border-border">
            No reward tiers yet.
          </p>
        )}
        {loyalty.rewardTiers
          .slice()
          .sort((a, b) => a.pointsRequired - b.pointsRequired)
          .map((t) => (
            <div key={t.id} className="grid grid-cols-[5rem_1fr_6rem_auto] items-end gap-2 p-2 rounded-lg border border-border bg-muted/30">
              <div>
                <Label className="text-[10px] text-muted-foreground">Points</Label>
                <Input className="h-8 text-sm" type="number" min={0} value={t.pointsRequired}
                  onChange={(e) => updTier(t.id, { pointsRequired: Math.max(0, +e.target.value || 0) })} />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">Reward</Label>
                <Input className="h-8 text-sm" value={t.reward}
                  onChange={(e) => updTier(t.id, { reward: e.target.value })} />
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">{currency.code} value</Label>
                <Input className="h-8 text-sm" type="number" min={0} value={t.valueCurrency ?? 0}
                  onChange={(e) => updTier(t.id, { valueCurrency: Math.max(0, +e.target.value || 0) })} />
              </div>
              <button onClick={() => rmTier(t.id)} className="p-1 rounded hover:bg-destructive/15 text-destructive">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Tip: Earn rules are evaluated top-to-bottom; the first matching rule wins. Use category + time window for happy-hour bonuses.
      </p>
    </Card>
  );
}

