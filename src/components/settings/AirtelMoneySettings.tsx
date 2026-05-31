import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { subscriptionPaymentService } from "@/lib/subscription-payment";
import { supabase } from "@/utils/supabase";
import {
  Smartphone,
  Shield,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Eye,
  EyeOff,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";

interface AirtelConfig {
  clientId: string;
  clientSecret: string;
  targetEnvironment: "sandbox" | "production";
  baseUrl: string;
}

export default function AirtelMoneySettings() {
  const [config, setConfig] = useState<AirtelConfig>({
    clientId: "",
    clientSecret: "",
    targetEnvironment: "production",
    baseUrl: "https://openapi.airtel.africa",
  });

  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [hasExistingConfig, setHasExistingConfig] = useState(false);

  useEffect(() => {
    void loadExistingConfig();
  }, []);

  const loadExistingConfig = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("airtel_money_config")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .single();

      if (data && !error) {
        const isProduction =
          data.target_environment === "production" ||
          !String(data.base_url).includes("openapiuat");
        setConfig({
          clientId: data.client_id_encrypted,
          clientSecret: data.client_secret_encrypted,
          targetEnvironment: isProduction ? "production" : "sandbox",
          baseUrl: data.base_url,
        });
        setHasExistingConfig(true);
      }
    } catch (error) {
      console.error("Error loading Airtel config:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleTestConnection = async () => {
    if (!config.clientId || !config.clientSecret) {
      toast.error("Please fill in client ID and secret");
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const result = await subscriptionPaymentService.testAirtelConnection(config);
      if (result.success) {
        setTestResult({ success: true, message: "OAuth token acquired successfully." });
        toast.success("Airtel Money connection test successful!");
      } else {
        setTestResult({ success: false, message: result.error || "Connection test failed" });
        toast.error("Connection test failed");
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Connection test failed";
      setTestResult({ success: false, message: msg });
      toast.error(msg);
    } finally {
      setTesting(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!config.clientId || !config.clientSecret) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      await supabase
        .from("airtel_money_config")
        .update({ is_active: false })
        .eq("user_id", user.id);

      const { error } = await supabase.from("airtel_money_config").insert({
        user_id: user.id,
        client_id_encrypted: config.clientId,
        client_secret_encrypted: config.clientSecret,
        target_environment: config.targetEnvironment,
        base_url: config.baseUrl,
        is_active: true,
      });

      if (error) throw error;
      setHasExistingConfig(true);
      toast.success("Airtel Money configuration saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save configuration");
    } finally {
      setSaving(false);
    }
  };

  const handleEnvironmentChange = (environment: "sandbox" | "production") => {
    setConfig((prev) => ({
      ...prev,
      targetEnvironment: environment,
      baseUrl:
        environment === "sandbox"
          ? "https://openapiuat.airtel.africa"
          : "https://openapi.airtel.africa",
    }));
  };

  if (loading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span className="ml-2">Loading configuration...</span>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center">
            <Smartphone className="h-5 w-5 text-destructive" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">Airtel Money configuration</h3>
            <p className="text-sm text-muted-foreground">
              Production uses <code className="text-xs">https://openapi.airtel.africa</code>. Set platform secrets on the subscription-payment edge function, or save venue credentials below.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Environment</Label>
              <Select value={config.targetEnvironment} onValueChange={handleEnvironmentChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sandbox">Sandbox (UAT)</SelectItem>
                  <SelectItem value="production">Production</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Base URL</Label>
              <Input
                value={config.baseUrl}
                onChange={(e) => setConfig((prev) => ({ ...prev, baseUrl: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Client ID</Label>
            <Input
              value={config.clientId}
              onChange={(e) => setConfig((prev) => ({ ...prev, clientId: e.target.value }))}
              placeholder="From Airtel developer portal"
            />
          </div>

          <div className="space-y-2">
            <Label>Client secret</Label>
            <div className="relative">
              <Input
                type={showSecret ? "text" : "password"}
                value={config.clientSecret}
                onChange={(e) => setConfig((prev) => ({ ...prev, clientSecret: e.target.value }))}
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setShowSecret(!showSecret)}
              >
                {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          {testResult && (
            <div
              className={`p-3 rounded-lg border ${
                testResult.success
                  ? "border-success/40 bg-success/5"
                  : "border-destructive/40 bg-destructive/5"
              }`}
            >
              <div className="flex items-center gap-2">
                {testResult.success ? (
                  <CheckCircle className="h-4 w-4 text-success" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                )}
                <span className="text-sm font-medium">
                  {testResult.success ? "Connection successful" : "Connection failed"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{testResult.message}</p>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              onClick={handleTestConnection}
              disabled={testing || !config.clientId || !config.clientSecret}
            >
              {testing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Test connection
            </Button>
            <Button
              onClick={handleSaveConfig}
              disabled={saving || !config.clientId || !config.clientSecret}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {hasExistingConfig ? "Update configuration" : "Save configuration"}
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-start gap-3">
          <Shield className="h-5 w-5 text-primary mt-0.5" />
          <div className="space-y-2 text-sm text-muted-foreground">
            <h4 className="font-medium text-foreground">Airtel setup checklist</h4>
            <p>
              1. Register at{" "}
              <a
                href="https://developers.airtel.africa"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline inline-flex items-center gap-1"
              >
                Airtel Africa Developer <ExternalLink className="h-3 w-3" />
              </a>
            </p>
            <p>2. Enable Collection API on your production application</p>
            <p>3. Supabase secrets: <code className="text-xs">AIRTEL_CLIENT_ID</code>, <code className="text-xs">AIRTEL_CLIENT_SECRET</code>, <code className="text-xs">AIRTEL_BASE_URL=https://openapi.airtel.africa</code></p>
            <p>4. Deploy: <code className="text-xs">supabase functions deploy subscription-payment</code></p>
            <p>5. Test from Billing → Mobile Money → Airtel Money</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
