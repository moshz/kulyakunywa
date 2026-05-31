import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type Lang = "en" | "lg";

const STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    welcome: "Welcome",
    tap_a_table: "Tap a table to start ordering. Sharing is fine — you'll get your own tab.",
    your_tab: "Your tab",
    call_waiter: "Call waiter",
    get_bill: "Get bill",
    water: "Water",
    split_bill: "Split bill",
    order_placed: "Order sent to the bar",
    preparing: "Preparing",
    served: "Ready",
    ordered: "Ordered",
    cancelled: "Cancelled",
    add_to_order: "Add to order",
    special_request: "Special request (optional)",
    request_placeholder: "e.g. no ice, extra lime, double shot, cold or warm",
    order_again: "Order again",
    last_round: "Your last round",
    one_tap_reorder: "Re-order in one tap",
    loyalty_points: "You have {n} points",
    earn_points: "Earn {n} points with this order",
    free_table: "Free",
    busy: "Busy",
    near_capacity_title: "This table is nearly full",
    near_capacity_body: "It looks like {used} of {seats} seats are taken. Are you sure you want to join?",
    join_anyway: "Join anyway",
    pick_other: "Pick another",
    offline_banner: "You're offline — orders will sync when connection returns.",
    eta_mins: "~{n} mins",
    unavailable: "Unavailable",
    drink_details: "Details",
    contains: "Contains",
    ingredients: "Ingredients",
  },
  lg: {
    welcome: "Tukusanyukidde",
    tap_a_table: "Komako ku mmeeza okutandika okusaba. Munaayinza okugaba — buli omu agenda kufuna akawunzi ke.",
    your_tab: "Akawunzi ko",
    call_waiter: "Yita omuweereza",
    get_bill: "Funa bbiiru",
    water: "Amazzi",
    split_bill: "Gaba bbiiru",
    order_placed: "Order esindiseddwa ku baa",
    preparing: "Etekateekebwa",
    served: "Etuse",
    ordered: "Esabiddwa",
    cancelled: "Esaziddwawo",
    add_to_order: "Gattako ku order",
    special_request: "Ekisaba ekirala (si kya tteeka)",
    request_placeholder: "ng'amazzi g'ennyonta, leeta nnyingi, eyokeddwa oba ennyogovu",
    order_again: "Saba nate",
    last_round: "Ebyo bye wasubizza ekisembayo",
    one_tap_reorder: "Saba nate okukomako kumu",
    loyalty_points: "Olina pointi {n}",
    earn_points: "Funamu pointi {n} mu order eno",
    free_table: "Tewali muntu",
    busy: "Yajjudde",
    near_capacity_title: "Emmeeza eno ekoma okujjula",
    near_capacity_body: "Entebbe {used} ku {seats} zikoleseddwa. Okakasizza okugattako?",
    join_anyway: "Gattako",
    pick_other: "Londa endala",
    offline_banner: "Tolinaako mukutu — orders zijja kuwerebwa nga gugadde.",
    eta_mins: "~ddakiika {n}",
    unavailable: "Tewali",
    drink_details: "Ebikwata ku kyo",
    contains: "Mulimu",
    ingredients: "Ebigenda",
  },
};

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<LangCtx | null>(null);

const LS = "bar-os:lang";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    if (typeof window === "undefined") return "en";
    return (localStorage.getItem(LS) as Lang) || "en";
  });
  useEffect(() => {
    try { localStorage.setItem(LS, lang); } catch { /* noop */ }
  }, [lang]);

  const t = (key: string, vars?: Record<string, string | number>) => {
    const raw = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
    if (!vars) return raw;
    return raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
  };

  return <Ctx.Provider value={{ lang, setLang: setLangState, t }}>{children}</Ctx.Provider>;
}

export function useLang() {
  const ctx = useContext(Ctx);
  if (!ctx) {
    return { lang: "en" as Lang, setLang: () => {}, t: (k: string) => STRINGS.en[k] ?? k };
  }
  return ctx;
}
