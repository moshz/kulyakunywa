import { useLang } from "@/lib/i18n";
import { Globe } from "lucide-react";

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`inline-flex items-center gap-1 rounded-full border border-border bg-card text-[11px] ${className}`}>
      <span className="pl-2 text-muted-foreground"><Globe className="h-3 w-3" /></span>
      <button
        onClick={() => setLang("en")}
        className={`px-2 py-1 rounded-full font-medium transition-colors ${
          lang === "en" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
        }`}
      >EN</button>
      <button
        onClick={() => setLang("lg")}
        className={`px-2 py-1 rounded-full font-medium transition-colors ${
          lang === "lg" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
        }`}
      >LG</button>
    </div>
  );
}
