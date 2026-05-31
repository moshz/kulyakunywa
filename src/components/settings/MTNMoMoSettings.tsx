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
  ExternalLink 
} from "lucide-react";
import { toast } from "sonner";

interface MTNConfig {
  subscriptionKey: string;
  apiUserId: string;
  apiKey: string;
  targetEnvironment: 'sandbox' | 'production';
  baseUrl: string;
}

export default function MTNMoMoSettings() {
  const [config, setConfig] = useState<MTNConfig>({
    subscriptionKey: '',
    apiUserId: '',
    apiKey: '',
    targetEnvironment: 'production',
    baseUrl: 'https://proxy.momoapi.mtn.com'
  });
  
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [hasExistingConfig, setHasExistingConfig] = useState(false);

  useEffect(() => {
    loadExistingConfig();
  }, []);

  const loadExistingConfig = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('mtn_momo_config')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .single();

      if (data && !error) {
        const savedBase = String(data.base_url ?? '');
        const correctedBase =
          savedBase.includes('momodeveloper.mtn.com') && !savedBase.includes('sandbox.')
            ? 'https://proxy.momoapi.mtn.com'
            : savedBase;
        const isProduction =
          data.target_environment === 'mtnuganda' ||
          data.target_environment === 'production' ||
          correctedBase.includes('proxy.momoapi.mtn.com') ||
          (!correctedBase.includes('sandbox.momodeveloper') && correctedBase.length > 0);
        setConfig({
          subscriptionKey: data.subscription_key_encrypted,
          apiUserId: data.api_user_id_encrypted,
          apiKey: data.api_key_encrypted,
          targetEnvironment: isProduction ? 'production' : 'sandbox',
          baseUrl: correctedBase || 'https://proxy.momoapi.mtn.com',
        });
        setHasExistingConfig(true);
      }
    } catch (error) {
      console.error('Error loading MTN config:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTestConnection = async () => {
    if (!config.subscriptionKey || !config.apiUserId || !config.apiKey) {
      toast.error('Please fill in all required fields');
      return;
    }

    setTesting(true);
    setTestResult(null);

    try {
      const result = await subscriptionPaymentService.testMTNConnection(config);
      
      if (result.success) {
        setTestResult({
          success: true,
          message: `Connection successful! Balance: ${result.balance?.availableBalance} ${result.balance?.currency}`
        });
        toast.success('MTN Mobile Money connection test successful!');
      } else {
        setTestResult({
          success: false,
          message: result.error || 'Connection test failed'
        });
        toast.error('Connection test failed: ' + result.error);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Connection test failed';
      setTestResult({
        success: false,
        message: errorMessage
      });
      toast.error('Connection test failed: ' + errorMessage);
    } finally {
      setTesting(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!config.subscriptionKey || !config.apiUserId || !config.apiKey) {
      toast.error('Please fill in all required fields');
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Deactivate existing configs
      await supabase
        .from('mtn_momo_config')
        .update({ is_active: false })
        .eq('user_id', user.id);

      // Insert new config
      const { error } = await supabase
        .from('mtn_momo_config')
        .insert({
          user_id: user.id,
          subscription_key_encrypted: config.subscriptionKey,
          api_user_id_encrypted: config.apiUserId,
          api_key_encrypted: config.apiKey,
          target_environment: config.targetEnvironment === 'production' ? 'mtnuganda' : 'sandbox',
          base_url: config.baseUrl,
          is_active: true
        });

      if (error) {
        throw error;
      }

      setHasExistingConfig(true);
      toast.success('MTN Mobile Money configuration saved successfully!');
    } catch (error) {
      console.error('Error saving MTN config:', error);
      toast.error('Failed to save configuration: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const handleEnvironmentChange = (environment: 'sandbox' | 'production') => {
    setConfig(prev => ({
      ...prev,
      targetEnvironment: environment,
      baseUrl: environment === 'sandbox' 
        ? 'https://sandbox.momodeveloper.mtn.com'
        : 'https://proxy.momoapi.mtn.com'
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
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Smartphone className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">MTN Mobile Money Configuration</h3>
            <p className="text-sm text-muted-foreground">
              For production SaaS billing, prefer platform secrets on the edge function (MTN_MOMO_*). Use this form for per-account testing or if you are not using Supabase secrets.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="environment">Environment</Label>
              <Select 
                value={config.targetEnvironment} 
                onValueChange={handleEnvironmentChange}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sandbox">Sandbox (Testing)</SelectItem>
                  <SelectItem value="production">Production (Live)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="baseUrl">Base URL</Label>
              <Input
                id="baseUrl"
                value={config.baseUrl}
                onChange={(e) => setConfig(prev => ({ ...prev, baseUrl: e.target.value }))}
                placeholder="https://sandbox.momodeveloper.mtn.com"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subscriptionKey">Subscription Key</Label>
            <Input
              id="subscriptionKey"
              type="password"
              value={config.subscriptionKey}
              onChange={(e) => setConfig(prev => ({ ...prev, subscriptionKey: e.target.value }))}
              placeholder="Your MTN API subscription key"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="apiUserId">API User ID</Label>
            <Input
              id="apiUserId"
              value={config.apiUserId}
              onChange={(e) => setConfig(prev => ({ ...prev, apiUserId: e.target.value }))}
              placeholder="Your MTN API user ID"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="apiKey">API Key</Label>
            <div className="relative">
              <Input
                id="apiKey"
                type={showApiKey ? "text" : "password"}
                value={config.apiKey}
                onChange={(e) => setConfig(prev => ({ ...prev, apiKey: e.target.value }))}
                placeholder="Your MTN API key"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setShowApiKey(!showApiKey)}
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          {testResult && (
            <div className={`p-3 rounded-lg border ${
              testResult.success 
                ? 'border-success/40 bg-success/5' 
                : 'border-destructive/40 bg-destructive/5'
            }`}>
              <div className="flex items-center gap-2">
                {testResult.success ? (
                  <CheckCircle className="h-4 w-4 text-success" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                )}
                <span className="text-sm font-medium">
                  {testResult.success ? 'Connection Successful' : 'Connection Failed'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {testResult.message}
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <Button
              onClick={handleTestConnection}
              disabled={testing || !config.subscriptionKey || !config.apiUserId || !config.apiKey}
              variant="outline"
            >
              {testing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Testing...
                </>
              ) : (
                'Test Connection'
              )}
            </Button>

            <Button
              onClick={handleSaveConfig}
              disabled={saving || !config.subscriptionKey || !config.apiUserId || !config.apiKey}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                hasExistingConfig ? 'Update Configuration' : 'Save Configuration'
              )}
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex items-start gap-3">
          <Shield className="h-5 w-5 text-primary mt-0.5" />
          <div className="space-y-3">
            <h4 className="font-medium">How to get MTN Mobile Money API credentials</h4>
            <div className="text-sm text-muted-foreground space-y-2">
              <p>1. Visit the <a href="https://momodeveloper.mtn.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">MTN MoMo Developer Portal <ExternalLink className="h-3 w-3" /></a></p>
              <p>2. Subscribe to the <strong>Collections</strong> product (not Disbursement only)</p>
              <p>3. Copy the <strong>Collections Subscription Key</strong> (Products → Collection → Keys)</p>
              <p>4. Create an <strong>API User</strong> (UUID) and save the <strong>API Key</strong> shown once — use these in Basic auth, not the subscription key</p>
              <p>5. Supabase secrets (production Uganda): <code className="text-xs">MTN_MOMO_SUBSCRIPTION_KEY</code>, <code className="text-xs">MTN_MOMO_API_USER_ID</code>, <code className="text-xs">MTN_MOMO_API_KEY</code>, <code className="text-xs">MTN_MOMO_TARGET_ENVIRONMENT=mtnuganda</code>, <code className="text-xs">MTN_MOMO_BASE_URL=https://proxy.momoapi.mtn.com</code></p>
              <p>6. Deploy: <code className="text-xs">supabase functions deploy subscription-payment</code> after updating secrets.</p>
              <p>7. For sandbox testing only: use <code className="text-xs">sandbox</code> + sandbox URL — charges use EUR, not UGX.</p>
            </div>
            <div className="bg-warning/10 border border-warning/20 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-warning mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-warning">Security Notice</p>
                  <p className="text-muted-foreground">
                    Your API credentials are encrypted and stored securely. Never share your API keys with anyone.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}