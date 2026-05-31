import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/utils/supabase";
import { Loader2, CheckCircle, XCircle, AlertTriangle, Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";

interface MTNCredentials {
  subscriptionKey: string;
  apiUserId: string;
  apiKey: string;
  targetEnvironment: 'sandbox' | 'mtnuganda';
  baseUrl: string;
}

interface TestResult {
  success: boolean;
  error?: string;
  balance?: any;
  details?: string;
}

interface EnvironmentConfig {
  hasCredentials: boolean;
  environment?: string;
  baseUrl?: string;
  currency?: string;
  missingSecrets: string[];
}

export default function MTNCredentialsTest() {
  const [credentials, setCredentials] = useState<MTNCredentials>({
    subscriptionKey: '',
    apiUserId: '',
    apiKey: '',
    targetEnvironment: 'mtnuganda',
    baseUrl: 'https://proxy.momoapi.mtn.com'
  });
  
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [setupCommands, setSetupCommands] = useState<string>('');
  const [currentConfig, setCurrentConfig] = useState<EnvironmentConfig | null>(null);

  const baseUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mtn-setup`;

  const getAuthHeaders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      throw new Error('User not authenticated');
    }
    
    return {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    };
  };

  const loadCurrentConfig = async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(baseUrl, {
        method: 'GET',
        headers,
      });

      const result = await response.json();
      
      if (response.ok && result.success) {
        setCurrentConfig(result.data);
      } else {
        console.error('Failed to load config:', result.error);
      }
    } catch (error) {
      console.error('Error loading config:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCurrentConfig();
  }, []);

  const handleTest = async () => {
    setTesting(true);
    setResult(null);
    
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'test',
          credentials
        }),
      });

      const result = await response.json();
      
      if (response.ok) {
        setResult(result.data);
      } else {
        setResult({
          success: false,
          error: result.error || 'Test failed',
          details: result.details
        });
      }
    } catch (error) {
      setResult({
        success: false,
        error: error instanceof Error ? error.message : 'Test failed'
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSetupCommands('');
    
    try {
      const headers = await getAuthHeaders();
      const response = await fetch(baseUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'save',
          credentials
        }),
      });

      const result = await response.json();
      
      if (response.ok && result.success) {
        setSetupCommands(result.data.message || '');
        toast.success('Setup commands generated successfully!');
      } else {
        toast.error(result.error || 'Failed to generate setup commands');
        if (result.data?.error) {
          setResult({
            success: false,
            error: result.data.error,
            details: result.data.details
          });
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleSandboxMode = () => {
    setCredentials(prev => ({
      ...prev,
      targetEnvironment: 'sandbox',
      baseUrl: 'https://sandbox.momodeveloper.mtn.com'
    }));
  };

  const handleProductionMode = () => {
    setCredentials(prev => ({
      ...prev,
      targetEnvironment: 'mtnuganda',
      baseUrl: 'https://proxy.momoapi.mtn.com'
    }));
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied to clipboard!');
    } catch (error) {
      toast.error('Failed to copy to clipboard');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">MTN MoMo API Setup & Testing</h2>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={loadCurrentConfig}
            disabled={loading}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </Button>
        </div>

        {/* Current Environment Status */}
        {currentConfig && (
          <Alert className={currentConfig.hasCredentials ? 'border-green-200 bg-green-50' : 'border-yellow-200 bg-yellow-50'}>
            <div className="flex items-center gap-2">
              {currentConfig.hasCredentials ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
              )}
              <AlertDescription>
                {currentConfig.hasCredentials ? (
                  <div>
                    <p className="font-medium text-green-800">MTN MoMo is configured</p>
                    <p className="text-sm text-green-700 mt-1">
                      Environment: {currentConfig.environment} | Currency: {currentConfig.currency}
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="font-medium text-yellow-800">MTN MoMo not configured</p>
                    <p className="text-sm text-yellow-700 mt-1">
                      Missing: {currentConfig.missingSecrets.join(', ')}
                    </p>
                  </div>
                )}
              </AlertDescription>
            </div>
          </Alert>
        )}

        <div className="space-y-4 mt-6">
          <div className="grid grid-cols-2 gap-2">
            <Button 
              variant={credentials.targetEnvironment === 'sandbox' ? 'default' : 'outline'}
              onClick={handleSandboxMode}
              size="sm"
            >
              Sandbox Mode
            </Button>
            <Button 
              variant={credentials.targetEnvironment === 'mtnuganda' ? 'default' : 'outline'}
              onClick={handleProductionMode}
              size="sm"
            >
              Production Mode
            </Button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <Label htmlFor="subscriptionKey">Subscription Key</Label>
                <Input
                  id="subscriptionKey"
                  type="password"
                  value={credentials.subscriptionKey}
                  onChange={(e) => setCredentials(prev => ({ ...prev, subscriptionKey: e.target.value }))}
                  placeholder="Enter your MTN MoMo subscription key"
                />
              </div>

              <div>
                <Label htmlFor="apiUserId">API User ID (UUID)</Label>
                <Input
                  id="apiUserId"
                  value={credentials.apiUserId}
                  onChange={(e) => setCredentials(prev => ({ ...prev, apiUserId: e.target.value }))}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                />
              </div>

              <div>
                <Label htmlFor="apiKey">API Key</Label>
                <Input
                  id="apiKey"
                  type="password"
                  value={credentials.apiKey}
                  onChange={(e) => setCredentials(prev => ({ ...prev, apiKey: e.target.value }))}
                  placeholder="Enter your Collections API key"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <Label htmlFor="baseUrl">Base URL</Label>
                <Input
                  id="baseUrl"
                  value={credentials.baseUrl}
                  onChange={(e) => setCredentials(prev => ({ ...prev, baseUrl: e.target.value }))}
                  placeholder="https://proxy.momoapi.mtn.com"
                />
              </div>

              <div>
                <Label htmlFor="targetEnvironment">Target Environment</Label>
                <Input
                  id="targetEnvironment"
                  value={credentials.targetEnvironment}
                  onChange={(e) => setCredentials(prev => ({ ...prev, targetEnvironment: e.target.value as 'sandbox' | 'mtnuganda' }))}
                  placeholder="mtnuganda or sandbox"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button 
              onClick={handleTest} 
              disabled={testing || !credentials.subscriptionKey || !credentials.apiUserId || !credentials.apiKey}
              className="flex-1"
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
              onClick={handleSave} 
              disabled={saving || !result?.success}
              variant="outline"
              className="flex-1"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Generating...
                </>
              ) : (
                'Generate Setup Commands'
              )}
            </Button>
          </div>

          {/* Test Results */}
          {result && (
            <Alert className={result.success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}>
              <div className="flex items-center gap-2">
                {result.success ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-600" />
                )}
                <AlertDescription>
                  {result.success ? (
                    <div>
                      <p className="font-medium text-green-800">Connection Successful!</p>
                      {result.balance && (
                        <p className="text-sm text-green-700 mt-1">
                          Account Balance: {result.balance.availableBalance} {result.balance.currency}
                        </p>
                      )}
                      <p className="text-sm text-green-700 mt-1">{result.details}</p>
                    </div>
                  ) : (
                    <div>
                      <p className="font-medium text-red-800">{result.error}</p>
                      {result.details && (
                        <p className="text-sm text-red-700 mt-1">{result.details}</p>
                      )}
                    </div>
                  )}
                </AlertDescription>
              </div>
            </Alert>
          )}

          {/* Setup Commands */}
          {setupCommands && (
            <Card className="p-4 bg-gray-50">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium">Setup Commands</h3>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => copyToClipboard(setupCommands)}
                >
                  <Copy className="h-4 w-4 mr-1" />
                  Copy
                </Button>
              </div>
              <Textarea
                value={setupCommands}
                readOnly
                className="font-mono text-sm bg-white"
                rows={8}
              />
              <p className="text-xs text-muted-foreground mt-2">
                Run these commands in your terminal, then deploy your edge function with: 
                <code className="bg-gray-200 px-1 rounded ml-1">supabase functions deploy subscription-payment</code>
              </p>
            </Card>
          )}
        </div>
      </Card>

      {/* Instructions */}
      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription className="text-sm">
          <p className="font-medium mb-2">Setup Instructions:</p>
          <ol className="list-decimal pl-4 space-y-1">
            <li>Get your credentials from the MTN MoMo Developer Portal</li>
            <li>Test the connection using the form above</li>
            <li>Generate and run the setup commands</li>
            <li>Deploy your edge function: <code>supabase functions deploy subscription-payment</code></li>
            <li>Test a payment in your billing page</li>
          </ol>
        </AlertDescription>
      </Alert>
    </div>
  );
}