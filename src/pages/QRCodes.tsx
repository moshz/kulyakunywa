import { useTables } from "@/hooks/use-tables";
import { useRooms } from "@/hooks/use-rooms";
import { useTenant } from "@/context/TenantContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QRCodeSVG } from "qrcode.react";
import { Download, Printer, ExternalLink, Globe, Settings, Smartphone, CreditCard, Check, X, Plus, Table, Bed, Utensils, Building } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { useBar } from "@/context/BarContext";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  chunkArray,
  escapeHtml,
  rasterizeQrValueToPngDataUrl,
} from "@/utils/qr-print";
import {
  buildRoomQrUrl,
  buildTableQrUrl,
  buildVenuePickerQrUrl,
  buildRoomPickerQrUrl,
  type VenueQrTenantContext,
} from "@/utils/venue-qr-url";
import type { BarTable, HotelRoom } from "@/types/bar";

type QrPrintLayout = "a4-8" | "thermal";

export default function QRCodes() {
  const { tables, loading: tablesLoading, error: tablesError } = useTables();
  const { rooms, loading: roomsLoading, error: roomsError } = useRooms();
  const { currentTenant } = useTenant();
  const { venueProfile } = useBar();
  const printRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<"tables" | "rooms">("tables");
  const [showPaymentSettings, setShowPaymentSettings] = useState(false);
  const [showPrintSelection, setShowPrintSelection] = useState(false);
  const [printLayout, setPrintLayout] = useState<QrPrintLayout>("a4-8");
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [selectedRooms, setSelectedRooms] = useState<string[]>([]);
  const [paymentCodes, setPaymentCodes] = useState({
    mtnMerchantCode: "",
    airtelMerchantCode: "",
  });

  const loading = activeTab === "tables" ? tablesLoading : roomsLoading;
  const error = activeTab === "tables" ? tablesError : roomsError;

  useEffect(() => {
    setPaymentCodes({
      mtnMerchantCode: venueProfile.mtnMerchantCode ?? "",
      airtelMerchantCode: venueProfile.airtelMerchantCode ?? "",
    });
  }, [venueProfile.mtnMerchantCode, venueProfile.airtelMerchantCode]);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  
  // Professional tenant-isolated URLs - only generate if we have a valid tenant
  if (!currentTenant?.slug) {
    return (
      <div className="space-y-5">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-medium text-foreground">QR Codes</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">Print and stick on each table — customers scan to order & pay</p>
          </div>
        </div>

        <div className="max-w-lg mx-auto border border-border rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <Globe className="h-5 w-5 text-destructive" />
          </div>
          <h2 className="text-base font-medium text-foreground mb-2">Business Setup Required</h2>
          <p className="text-[13px] text-muted-foreground mb-5 leading-relaxed">
            Your business needs to be properly configured before QR codes can be generated. Please ensure your business profile is complete.
          </p>
          <Link to="/settings" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-[13px] font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors">
            <Settings className="h-3.5 w-3.5" />
            Complete Business Setup
          </Link>
        </div>
      </div>
    );
  }

  const tenantSlug = currentTenant.slug;
  const tenantId = currentTenant.id;
  const venueName = currentTenant.name;
  const qrCtx: VenueQrTenantContext = { tenantId, tenantSlug };
  const venueUrl = buildVenuePickerQrUrl(baseUrl, qrCtx);
  const roomPickerUrl = buildRoomPickerQrUrl(baseUrl, qrCtx);
  const tableQrUrl = (tableId: string) => buildTableQrUrl(baseUrl, tableId, qrCtx);
  const roomQrUrl = (roomId: string) => buildRoomQrUrl(baseUrl, roomId, qrCtx);

  const downloadSvg = (svgEl: SVGSVGElement | null, filename: string) => {
    if (!svgEl) return;
    const data = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([data], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printSelected = async (
    tablesToPrint: BarTable[] = tables,
    layout: QrPrintLayout = "thermal"
  ) => {
    try {
      const sorted = [...tablesToPrint].sort((a, b) => a.number - b.number);
      if (sorted.length === 0) {
        toast.error("No tables to print.");
        return;
      }

      const qrPx = layout === "a4-8" ? 128 : 208;
      const qrDataUrls = new Map<string, string>();
      try {
        await Promise.all(
          sorted.map(async (table) => {
            const tableUrl = tableQrUrl(table.id);
            const png = await rasterizeQrValueToPngDataUrl(tableUrl, qrPx);
            qrDataUrls.set(table.id, png);
          })
        );
      } catch (e) {
        console.error(e);
        toast.error("Could not generate QR images. Please try again.");
        return;
      }

      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        toast.error("Pop-up blocked. Allow pop-ups to print QR codes.");
        return;
      }

      const safeVenue = escapeHtml(venueName);
      const layoutBodyClass = layout === "a4-8" ? "layout-a48" : "layout-thermal";
      const payMtn = paymentCodes.mtnMerchantCode.trim();
      const payAir = paymentCodes.airtelMerchantCode.trim();

      const pageRule =
        layout === "a4-8"
          ? "@page { size: A4 portrait; margin: 8mm; }"
          : "@page { margin: 3mm; size: auto; }";

      const paymentSection = (compact: boolean) => {
        if (!payMtn && !payAir) return "";
        const wrapClass = compact ? "payment-wrap payment-wrap--compact" : "payment-wrap";
        return `
          <div class="${wrapClass}">
            <div class="payment-title">Mobile money</div>
            <div class="payment-codes">
              ${payMtn ? `<div class="payment-code"><strong>MTN</strong><div>${escapeHtml(payMtn)}</div></div>` : ""}
              ${payAir ? `<div class="payment-code"><strong>Airtel</strong><div>${escapeHtml(payAir)}</div></div>` : ""}
            </div>
          </div>`;
      };

      const cardHtml = (table: BarTable, variant: "sheet" | "thermal") => {
        const tableUrl = tableQrUrl(table.id);
        const qr = qrDataUrls.get(table.id) ?? "";
        const zoneEsc = escapeHtml(table.zone);
        const compact = variant === "sheet";
        return `
          <article class="qr-card qr-card--${variant}">
            <div class="venue-name">${safeVenue}</div>
            <div class="table-number">Table ${table.number}</div>
            <div class="table-info">${zoneEsc} · ${table.seats} seats</div>
            <div class="qr-container">
              <img src="${qr}" alt="" class="qr-image" width="${qrPx}" height="${qrPx}" />
            </div>
            <div class="scan-text">Scan to order</div>
            <div class="url-text">${escapeHtml(tableUrl)}</div>
            ${paymentSection(compact)}
          </article>`;
      };

      let innerBody: string;
      if (layout === "a4-8") {
        const pages = chunkArray(sorted, 8);
        innerBody = `
          <header class="doc-header">
            <h1>${safeVenue}</h1>
            <p>Table QR codes — scan to order and pay (8 per sheet)</p>
          </header>
          ${pages
            .map(
              (slice) => `
          <section class="qr-sheet">
            <div class="qr-grid">${slice.map((t) => cardHtml(t, "sheet")).join("")}</div>
          </section>`
            )
            .join("")}`;
      } else {
        innerBody = sorted
          .map(
            (t) => `
          <section class="thermal-page">
            ${cardHtml(t, "thermal")}
          </section>`
          )
          .join("");
      }

      const printContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>QR codes — ${safeVenue}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: #fff;
      color: #111;
    }
    body.layout-a48 { padding: 4mm 6mm 8mm; }
    body.layout-thermal { padding: 2mm 0 6mm; }

    .doc-header {
      text-align: center;
      border-bottom: 2px solid #000;
      padding-bottom: 3mm;
      margin-bottom: 4mm;
    }
    .doc-header h1 { font-size: 18pt; font-weight: 700; }
    .doc-header p { font-size: 9pt; color: #444; margin-top: 1mm; }

    .layout-a48 .qr-sheet {
      page-break-after: always;
      break-after: page;
    }
    .layout-a48 .qr-sheet:last-of-type {
      page-break-after: auto;
      break-after: auto;
    }
    .layout-a48 .qr-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 2.5mm;
    }

    .layout-a48 .qr-card--sheet {
      border: 1px solid #000;
      border-radius: 1.5mm;
      padding: 2mm 1.5mm;
      text-align: center;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .layout-a48 .qr-card--sheet .venue-name {
      font-size: 6pt;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #333;
    }
    .layout-a48 .qr-card--sheet .table-number {
      font-size: 11pt;
      font-weight: 700;
      margin: 0.8mm 0;
      line-height: 1.1;
    }
    .layout-a48 .qr-card--sheet .table-info {
      font-size: 6pt;
      color: #444;
      margin-bottom: 1mm;
    }
    .layout-a48 .qr-card--sheet .qr-container {
      border: 1px solid #bbb;
      display: inline-block;
      padding: 0.8mm;
      margin: 0.5mm auto;
    }
    .layout-a48 .qr-card--sheet .qr-image {
      display: block;
      width: 26mm;
      height: 26mm;
      object-fit: contain;
    }
    .layout-a48 .qr-card--sheet .scan-text { font-size: 6pt; font-weight: 600; margin-top: 1mm; }
    .layout-a48 .qr-card--sheet .url-text {
      font-size: 4.5pt;
      color: #555;
      word-break: break-all;
      line-height: 1.15;
      margin-top: 0.8mm;
    }
    .layout-a48 .payment-wrap { margin-top: 1.5mm; padding-top: 1.5mm; border-top: 1px solid #ccc; }
    .layout-a48 .payment-wrap--compact .payment-title { font-size: 5.5pt; }
    .layout-a48 .payment-wrap--compact .payment-codes { display: flex; gap: 1mm; justify-content: center; flex-wrap: wrap; }
    .layout-a48 .payment-wrap--compact .payment-code {
      font-size: 5pt;
      padding: 0.5mm 1mm;
      background: #f4f4f4;
      border-radius: 0.8mm;
      text-align: center;
    }
    .layout-a48 .payment-wrap--compact .payment-code strong { display: block; font-size: 5.5pt; }

    .layout-thermal .thermal-page {
      width: 72mm;
      max-width: 100%;
      margin: 0 auto 5mm;
      page-break-after: always;
      break-after: page;
    }
    .layout-thermal .thermal-page:last-of-type {
      page-break-after: auto;
      break-after: auto;
    }
    .layout-thermal .qr-card--thermal {
      border: 2px solid #000;
      border-radius: 2.5mm;
      padding: 3mm 3mm 4mm;
      text-align: center;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .layout-thermal .qr-card--thermal .venue-name {
      font-size: 8pt;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      color: #333;
    }
    .layout-thermal .qr-card--thermal .table-number {
      font-size: 20pt;
      font-weight: 800;
      margin: 2mm 0;
      line-height: 1;
    }
    .layout-thermal .qr-card--thermal .table-info { font-size: 8pt; color: #444; margin-bottom: 2mm; }
    .layout-thermal .qr-card--thermal .qr-container {
      border: 1px solid #999;
      display: inline-block;
      padding: 2mm;
      margin: 0 auto 2mm;
    }
    .layout-thermal .qr-card--thermal .qr-image {
      display: block;
      width: 52mm;
      height: 52mm;
      object-fit: contain;
    }
    .layout-thermal .qr-card--thermal .scan-text { font-size: 9pt; font-weight: 600; }
    .layout-thermal .qr-card--thermal .url-text {
      font-size: 6pt;
      color: #444;
      word-break: break-all;
      line-height: 1.25;
      margin-top: 2mm;
    }
    .layout-thermal .payment-wrap {
      margin-top: 3mm;
      padding-top: 3mm;
      border-top: 1px solid #ccc;
    }
    .layout-thermal .payment-title { font-size: 8pt; font-weight: 700; margin-bottom: 2mm; }
    .layout-thermal .payment-codes { display: flex; gap: 2mm; justify-content: center; flex-wrap: wrap; }
    .layout-thermal .payment-code {
      flex: 1;
      min-width: 28mm;
      font-size: 7pt;
      padding: 2mm;
      background: #f6f6f6;
      border-radius: 1.5mm;
      text-align: center;
    }
    .layout-thermal .payment-code strong { display: block; font-size: 8pt; margin-bottom: 1mm; }

    @media print {
      ${pageRule}
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  </style>
</head>
<body class="${layoutBodyClass}">
  ${innerBody}
  <script>
    (function () {
      function runPrint() {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            window.print();
            setTimeout(function () { window.close(); }, 400);
          });
        });
      }
      if (document.readyState === "complete") {
        setTimeout(runPrint, 50);
      } else {
        window.addEventListener("load", function () { setTimeout(runPrint, 50); });
      }
    })();
  </script>
</body>
</html>`;

      printWindow.document.open();
      printWindow.document.write(printContent);
      printWindow.document.close();
    } catch (error) {
      console.error("Error generating print document:", error);
      toast.error("Failed to prepare QR codes for printing. Please try again.");
    }
  };

  const handlePrintAll = () => {
    if (tables.length === 0) {
      alert('No tables available to print. Please add tables first.');
      return;
    }
    setShowPrintSelection(true);
  };

  const handlePrintSelected = async () => {
    if (selectedTables.length === 0) {
      alert('Please select at least one table to print.');
      return;
    }
    
    const tablesToPrint = tables.filter(table => selectedTables.includes(table.id));
    if (tablesToPrint.length === 0) {
      alert('Selected tables not found. Please try again.');
      return;
    }
    
    await printSelected(tablesToPrint, printLayout);
    setShowPrintSelection(false);
    setSelectedTables([]);
  };

  const toggleTableSelection = (tableId: string) => {
    setSelectedTables(prev => 
      prev.includes(tableId) 
        ? prev.filter(id => id !== tableId)
        : [...prev, tableId]
    );
  };

  const selectAllTables = () => {
    setSelectedTables(tables.map(table => table.id));
  };

  const deselectAllTables = () => {
    setSelectedTables([]);
  };

  const savePaymentCodes = () => {
    // TODO: Implement payment codes saving to tenant settings
    // This would typically save to the tenant's profile in the database
    console.log('Saving payment codes:', paymentCodes);
    setShowPaymentSettings(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-medium text-foreground">QR Codes</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">Print and stick on each table — customers scan to order & pay</p>
        </div>
        <div className="flex gap-1.5">
          <button onClick={() => setShowPaymentSettings(true)} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[13px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors">
            <Settings className="h-3.5 w-3.5" /> Payment Setup
          </button>
          {tables.length > 0 && (
            <button onClick={handlePrintAll} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[13px] font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors">
              <Printer className="h-3.5 w-3.5" /> Print QR Codes
            </button>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "tables" | "rooms")}>
        <TabsList className="w-full justify-start gap-0 h-auto pb-0 bg-transparent border-b border-border rounded-none p-0">
          <TabsTrigger value="tables" className="gap-1.5 rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 pb-2 pt-0 text-[13px] font-normal data-[state=active]:font-medium text-muted-foreground data-[state=active]:text-foreground mr-5 transition-none">
            <Utensils className="h-3.5 w-3.5" />
            Tables ({tables.length})
          </TabsTrigger>
          <TabsTrigger value="rooms" className="gap-1.5 rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 pb-2 pt-0 text-[13px] font-normal data-[state=active]:font-medium text-muted-foreground data-[state=active]:text-foreground transition-none">
            <Bed className="h-3.5 w-3.5" />
            Rooms ({rooms.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tables" className="space-y-5 mt-4">
          {loading && (
            <div className="flex items-center justify-center py-10">
              <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-foreground/30 border-t-foreground"></div>
                Loading tables...
              </div>
            </div>
          )}
          {error && (
            <div className="border border-border rounded-lg p-5 text-center">
              <p className="text-[13px] text-destructive mb-2">{error}</p>
              <p className="text-[12px] text-muted-foreground">
                Unable to load tables. Please try refreshing the page.
              </p>
            </div>
          )}

          {!loading && !error && (
            <>
              {/* Venue QR (table-picker) — always visible */}
              <div className="border border-border rounded-xl p-5">
                <div className="flex items-start gap-5">
                  <div className="bg-background p-2.5 rounded-lg border border-border flex-shrink-0 shadow-sm">
                    <QRCodeSVG value={venueUrl} size={110} level="M" />
                  </div>
                  <div className="flex-1 min-w-0 pt-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-6 h-6 rounded-md bg-foreground/5 flex items-center justify-center">
                        <Globe className="h-3.5 w-3.5 text-foreground/60" />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-foreground">Table Picker QR</p>
                        <p className="text-[11px] text-muted-foreground">Entrance / lobby area</p>
                      </div>
                    </div>
                    <p className="text-[12px] text-muted-foreground leading-relaxed mb-3">
                      Customers scan this QR at the entrance to see the live floor plan, browse available tables, and pick a seat directly from their phone.
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-foreground/50 truncate max-w-[280px]">{venueUrl}</span>
                      <a href={venueUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 h-6 px-2 rounded text-[11px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors flex-shrink-0">
                        <ExternalLink className="h-3 w-3" /> Open
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Empty state or table codes */}
              {tables.length === 0 ? (
                <div className="max-w-lg mx-auto border border-dashed border-border rounded-xl p-8 text-center">
                  <Table className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                  <h2 className="text-base font-medium text-foreground mb-1">No Tables Yet</h2>
                  <p className="text-[13px] text-muted-foreground mb-4">
                    QR codes are generated automatically when you create tables in Tables &amp; Rooms.
                  </p>
                  <Link to="/tables" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-[13px] font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors">
                    <Plus className="h-3.5 w-3.5" /> Add Tables
                  </Link>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[13px] font-medium text-foreground">Table QR Codes</p>
                      <p className="text-[12px] text-muted-foreground">
                        {tables.length} QR code{tables.length === 1 ? '' : 's'} ready for printing
                      </p>
                    </div>
                    <span className="text-[11px] text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      Auto-generated from tables
                    </span>
                  </div>
          
                  <div ref={printRef} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 print:grid-cols-2">
                    {tables.map((t) => {
                      const url = tableQrUrl(t.id);
                      const svgId = `qr-${t.id}`;
                      return (
                        <div key={t.id} className="border border-border rounded-lg p-4 text-center print:break-inside-avoid hover:bg-accent/30 transition-colors">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{venueName}</p>
                          <p className="text-lg font-semibold text-foreground mt-0.5 mb-0.5">Table {t.number}</p>
                          <p className="text-[11px] text-muted-foreground mb-3">{t.zone} · {t.seats} seats</p>
                          <div className="bg-background p-2 rounded-lg border border-border inline-block">
                            <QRCodeSVG id={svgId} value={url} size={130} level="M" />
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-2">Scan to order</p>
                          
                          {/* Payment Information */}
                          {(paymentCodes.mtnMerchantCode || paymentCodes.airtelMerchantCode) && (
                            <div className="mt-3 pt-3 border-t border-border text-[10px] text-muted-foreground">
                              <p className="font-medium text-foreground/60 mb-1">Mobile Money</p>
                              <div className="space-y-0.5">
                                {paymentCodes.mtnMerchantCode && (
                                  <div className="flex items-center justify-center gap-1">
                                    <span className="font-medium">MTN:</span>
                                    <span>{paymentCodes.mtnMerchantCode}</span>
                                  </div>
                                )}
                                {paymentCodes.airtelMerchantCode && (
                                  <div className="flex items-center justify-center gap-1">
                                    <span className="font-medium">Airtel:</span>
                                    <span>{paymentCodes.airtelMerchantCode}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                          
                          <div className="mt-3 flex gap-1 justify-center print:hidden">
                            <button
                              className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors"
                              onClick={() => printSelected([t], "thermal")}
                            >
                              <Printer className="h-3 w-3" /> Print
                            </button>
                            <button
                              className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors"
                              onClick={() => downloadSvg(document.getElementById(svgId) as unknown as SVGSVGElement, `table-${t.number}.svg`)}
                            >
                              <Download className="h-3 w-3" /> SVG
                            </button>
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors"
                            >
                              <ExternalLink className="h-3 w-3" /> Open
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="rooms" className="space-y-5 mt-4">
          {roomsLoading && (
            <div className="flex items-center justify-center py-10">
              <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-foreground/30 border-t-foreground"></div>
                Loading rooms...
              </div>
            </div>
          )}
          {roomsError && (
            <div className="border border-border rounded-lg p-5 text-center">
              <p className="text-[13px] text-destructive">{roomsError}</p>
            </div>
          )}

          {!roomsLoading && !roomsError && (
            <>
              {/* Venue QR (room-picker) — always visible */}
              <div className="border border-border rounded-xl p-5">
                <div className="flex items-start gap-5">
                  <div className="bg-background p-2.5 rounded-lg border border-border flex-shrink-0 shadow-sm">
                    <QRCodeSVG value={roomPickerUrl} size={110} level="M" />
                  </div>
                  <div className="flex-1 min-w-0 pt-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-6 h-6 rounded-md bg-foreground/5 flex items-center justify-center">
                        <Globe className="h-3.5 w-3.5 text-foreground/60" />
                      </span>
                      <div>
                        <p className="text-sm font-medium text-foreground">Room Picker QR</p>
                        <p className="text-[11px] text-muted-foreground">Reception / lobby area</p>
                      </div>
                    </div>
                    <p className="text-[12px] text-muted-foreground leading-relaxed mb-3">
                      Customers scan this QR at reception to browse available rooms and order room service directly from their phone.
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-foreground/50 truncate max-w-[280px]">{roomPickerUrl}</span>
                      <a href={roomPickerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 h-6 px-2 rounded text-[11px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors flex-shrink-0">
                        <ExternalLink className="h-3 w-3" /> Open
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Empty state or room codes */}
              {rooms.length === 0 ? (
                <div className="max-w-lg mx-auto border border-dashed border-border rounded-xl p-8 text-center">
                  <Bed className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                  <h2 className="text-base font-medium text-foreground mb-1">No Rooms Yet</h2>
                  <p className="text-[13px] text-muted-foreground mb-4">
                    Room QR codes are generated automatically when you add rooms in Tables &amp; Rooms.
                  </p>
                  <Link to="/tables" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-[13px] font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors">Add Rooms</Link>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[13px] font-medium text-foreground">Room QR Codes</p>
                      <p className="text-[12px] text-muted-foreground">
                        {rooms.length} code{rooms.length === 1 ? "" : "s"} — scan for in-room ordering
                      </p>
                    </div>
                    <span className="text-[11px] text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      Auto-generated from rooms
                    </span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                    {rooms.map((room) => {
                      const url = roomQrUrl(room.id);
                      const svgId = `qr-room-${room.id}`;
                      return (
                        <div key={room.id} className="border border-border rounded-lg p-4 text-center hover:bg-accent/30 transition-colors">
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{venueName}</p>
                          <p className="text-lg font-semibold text-foreground mt-0.5 mb-0.5">Room {room.number}</p>
                          <p className="text-[11px] text-muted-foreground mb-3">
                            Floor {room.floor} · {room.type}
                          </p>
                          <div className="bg-background p-2 rounded-lg border border-border inline-block">
                            <QRCodeSVG id={svgId} value={url} size={130} level="M" />
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-2">Scan for room service</p>
                          <div className="mt-3 flex gap-1 justify-center">
                            <button
                              className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors"
                              onClick={() => window.open(url, "_blank")}
                            >
                              <ExternalLink className="h-3 w-3" /> Open
                            </button>
                            <button
                              className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors"
                              onClick={() =>
                                downloadSvg(
                                  document.getElementById(svgId) as unknown as SVGSVGElement,
                                  `room-${room.number}.svg`
                                )
                              }
                            >
                              <Download className="h-3 w-3" /> SVG
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Payment Settings Modal */}
      {showPaymentSettings && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowPaymentSettings(false)}>
          <div className="w-full max-w-md bg-background border border-border rounded-xl shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-border">
              <h2 className="text-sm font-medium text-foreground">Mobile Money Setup</h2>
              <button onClick={() => setShowPaymentSettings(false)} className="h-7 w-7 flex items-center justify-center rounded hover:bg-secondary transition-colors">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            
            <div className="px-5 py-4 space-y-4">
              <p className="text-[13px] text-muted-foreground">
                Add your mobile money merchant codes so customers can pay directly using MTN Mobile Money or Airtel Money.
              </p>
              
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                    MTN Mobile Money Merchant Code
                  </label>
                  <input
                    type="text"
                    value={paymentCodes.mtnMerchantCode}
                    onChange={(e) => setPaymentCodes(prev => ({ ...prev, mtnMerchantCode: e.target.value }))}
                    placeholder="e.g., 123456"
                    className="w-full h-8 rounded-md border border-border bg-transparent px-2.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Your MTN Mobile Money merchant/till number for receiving payments
                  </p>
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                    Airtel Money Merchant Code
                  </label>
                  <input
                    type="text"
                    value={paymentCodes.airtelMerchantCode}
                    onChange={(e) => setPaymentCodes(prev => ({ ...prev, airtelMerchantCode: e.target.value }))}
                    placeholder="e.g., 789012"
                    className="w-full h-8 rounded-md border border-border bg-transparent px-2.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Your Airtel Money merchant/till number for receiving payments
                  </p>
                </div>
              </div>
              
              <div className="border border-border rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <CreditCard className="h-3.5 w-3.5 text-muted-foreground mt-0.5" />
                  <div className="text-[12px]">
                    <p className="font-medium text-foreground">How it works:</p>
                    <p className="text-muted-foreground mt-0.5">
                      These codes will be printed on QR code cards so customers can pay directly to your mobile money account after ordering.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex items-center justify-end gap-2 px-5 pb-4 pt-1">
              <button onClick={() => setShowPaymentSettings(false)} className="h-8 px-3 rounded-md text-[13px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors">
                Cancel
              </button>
              <button onClick={savePaymentCodes} className="h-8 px-4 rounded-md text-[13px] font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors">
                Save Payment Codes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table Selection Modal */}
      {showPrintSelection && tables.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowPrintSelection(false)}>
          <div className="w-full max-w-2xl bg-background border border-border rounded-xl shadow-lg max-h-[80vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-border">
              <div>
                <h2 className="text-sm font-medium text-foreground">Select Tables to Print</h2>
                <p className="text-[12px] text-muted-foreground">Choose which QR codes you want to print</p>
              </div>
              <button onClick={() => setShowPrintSelection(false)} className="h-7 w-7 flex items-center justify-center rounded hover:bg-secondary transition-colors">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="px-5 pt-4 pb-2 space-y-3">
              <p className="text-[11px] font-medium text-muted-foreground">Paper / printer</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(["a4-8", "thermal"] as QrPrintLayout[]).map((layout) => (
                  <div
                    key={layout}
                    className={`rounded-md border px-3 py-2.5 cursor-pointer transition-colors ${
                      printLayout === layout ? 'border-foreground bg-secondary' : 'border-border bg-background hover:bg-secondary/50'
                    }`}
                    onClick={() => setPrintLayout(layout)}
                  >
                    <p className="text-[13px] font-medium text-foreground">
                      {layout === "a4-8" ? "A4 sheet" : "Thermal / narrow roll"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {layout === "a4-8" ? "8 codes per page in a 4×2 grid" : "One label per print page (~72 mm wide)"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="flex items-center gap-2 px-5 py-2">
              <button onClick={selectAllTables} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[12px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors">
                <Check className="h-3 w-3" />
                Select All ({tables.length})
              </button>
              <button onClick={deselectAllTables} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[12px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors">
                <X className="h-3 w-3" />
                Clear Selection
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-2">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {tables.map((table) => (
                  <div
                    key={table.id}
                    className={`relative border rounded-lg p-3 cursor-pointer transition-all ${
                      selectedTables.includes(table.id) 
                        ? 'border-foreground bg-secondary' 
                        : 'border-border hover:border-foreground/40'
                    }`}
                    onClick={() => toggleTableSelection(table.id)}
                  >
                    {selectedTables.includes(table.id) && (
                      <div className="absolute top-1.5 right-1.5 w-4 h-4 bg-foreground rounded-full flex items-center justify-center">
                        <Check className="h-2.5 w-2.5 text-background" />
                      </div>
                    )}
                    
                    <div className="text-center">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">
                        {venueName}
                      </div>
                      <div className="text-sm font-semibold text-foreground mb-0.5">
                        Table {table.number}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {table.zone} · {table.seats} seats
                      </div>
                      
                      <div className="mt-2 bg-background p-1.5 rounded border border-border inline-block">
                        <QRCodeSVG value={tableQrUrl(table.id)} size={56} level="M" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="flex items-center justify-between px-5 py-3 border-t border-border">
              <span className="text-[12px] text-muted-foreground">
                {selectedTables.length} of {tables.length} tables selected
              </span>
              <div className="flex gap-2">
                <button onClick={() => setShowPrintSelection(false)} className="h-8 px-3 rounded-md text-[13px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors">
                  Cancel
                </button>
                <button 
                  onClick={handlePrintSelected}
                  disabled={selectedTables.length === 0}
                  className="h-8 px-4 rounded-md text-[13px] font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors disabled:opacity-40 inline-flex items-center gap-1.5"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Selected ({selectedTables.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
