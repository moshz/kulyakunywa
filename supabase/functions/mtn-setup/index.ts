import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-requested-with',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE',
  'Access-Control-Max-Age': '86400',
}

interface MTNCredentials {
  subscriptionKey: string
  apiUserId: string
  apiKey: string
  targetEnvironment: 'sandbox' | 'mtnuganda'
  baseUrl: string
}

interface SetupRequest {
  action: 'test' | 'save' | 'get_current'
  credentials?: MTNCredentials
}

const MTN_PRODUCTION_BASE_URL = 'https://proxy.momoapi.mtn.com'
const MTN_SANDBOX_BASE_URL = 'https://sandbox.momodeveloper.mtn.com'

function sanitizeSecret(value: string | undefined | null): string {
  return (value ?? '').trim().replace(/^['"]|['"]$/g, '')
}

function mtnBasicAuth(apiUserId: string, apiKey: string): string {
  const raw = `${apiUserId}:${apiKey}`
  const bytes = new TextEncoder().encode(raw)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

async function testMTNConnection(credentials: MTNCredentials): Promise<{
  success: boolean
  error?: string
  balance?: any
  details?: string
}> {
  try {
    // Validate credentials format
    if (!credentials.subscriptionKey || !credentials.apiUserId || !credentials.apiKey) {
      return {
        success: false,
        error: 'Missing required credentials',
        details: 'All fields (subscription key, API user ID, and API key) are required'
      }
    }

    // Validate UUID format for API User ID
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidPattern.test(credentials.apiUserId)) {
      return {
        success: false,
        error: 'Invalid API User ID format',
        details: 'API User ID must be a valid UUID (e.g., 12345678-1234-1234-1234-123456789012)'
      }
    }

    // Test authentication by getting access token
    const authCredentials = mtnBasicAuth(credentials.apiUserId, credentials.apiKey)
    const tokenUrl = `${credentials.baseUrl}/collection/token/`

    console.log('Testing MTN connection:', {
      tokenUrl,
      targetEnvironment: credentials.targetEnvironment,
      apiUserIdLength: credentials.apiUserId.length,
      subscriptionKeyLength: credentials.subscriptionKey.length,
    })

    const tokenResponse = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${authCredentials}`,
        'Ocp-Apim-Subscription-Key': credentials.subscriptionKey,
        'X-Target-Environment': credentials.targetEnvironment,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    })

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text()
      
      // Check for common error patterns
      if (errorText.includes('invalid_client')) {
        return {
          success: false,
          error: 'Invalid API credentials',
          details: 'The API User ID or API Key is incorrect. Make sure you\'re using the Collections API User UUID and the API Key (not the subscription key) for Basic authentication.'
        }
      }
      
      if (errorText.includes('subscription key')) {
        return {
          success: false,
          error: 'Invalid subscription key',
          details: 'The subscription key is incorrect or doesn\'t have access to the Collections API. Check your Collections product subscription.'
        }
      }

      if (errorText.includes('<!DOCTYPE') || errorText.includes('<html')) {
        return {
          success: false,
          error: 'Wrong API endpoint',
          details: `You're hitting the developer portal instead of the API. Use ${MTN_PRODUCTION_BASE_URL} for production or ${MTN_SANDBOX_BASE_URL} for sandbox.`
        }
      }

      return {
        success: false,
        error: `Authentication failed: ${tokenResponse.status}`,
        details: errorText
      }
    }

    const tokenData = await tokenResponse.json()
    const accessToken = tokenData.access_token

    if (!accessToken) {
      return {
        success: false,
        error: 'No access token received',
        details: 'The API returned a successful response but no access token was provided'
      }
    }

    // Test by getting account balance
    const balanceResponse = await fetch(`${credentials.baseUrl}/collection/v1_0/account/balance`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'X-Target-Environment': credentials.targetEnvironment,
        'Ocp-Apim-Subscription-Key': credentials.subscriptionKey,
        'Content-Type': 'application/json'
      }
    })

    if (!balanceResponse.ok) {
      const errorText = await balanceResponse.text()
      return {
        success: false,
        error: `Balance check failed: ${balanceResponse.status}`,
        details: errorText
      }
    }

    const balance = await balanceResponse.json()

    return {
      success: true,
      balance,
      details: 'Connection successful! Your MTN MoMo API credentials are working correctly.'
    }

  } catch (error) {
    console.error('MTN connection test error:', error)
    return {
      success: false,
      error: 'Connection test failed',
      details: error instanceof Error ? error.message : 'Unknown error occurred'
    }
  }
}

async function saveCredentialsAsSecrets(credentials: MTNCredentials): Promise<{
  success: boolean
  error?: string
  message?: string
}> {
  try {
    // This function would ideally use Supabase Management API to set secrets
    // For now, we'll return instructions for manual setup
    
    const currency = credentials.targetEnvironment === 'sandbox' ? 'EUR' : 'UGX'
    
    const secretsCommands = [
      `supabase secrets set MTN_MOMO_SUBSCRIPTION_KEY="${credentials.subscriptionKey}"`,
      `supabase secrets set MTN_MOMO_API_USER_ID="${credentials.apiUserId}"`,
      `supabase secrets set MTN_MOMO_API_KEY="${credentials.apiKey}"`,
      `supabase secrets set MTN_MOMO_TARGET_ENVIRONMENT="${credentials.targetEnvironment}"`,
      `supabase secrets set MTN_MOMO_BASE_URL="${credentials.baseUrl}"`,
      `supabase secrets set MTN_MOMO_CURRENCY="${currency}"`,
    ]

    if (credentials.targetEnvironment === 'sandbox') {
      secretsCommands.push(`supabase secrets set MTN_MOMO_SANDBOX_AMOUNT_EUR="1"`)
    }

    return {
      success: true,
      message: 'Run these commands in your terminal to set up the secrets:\n\n' + secretsCommands.join('\n')
    }

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate setup commands'
    }
  }
}

function getCurrentEnvironmentConfig(): {
  hasCredentials: boolean
  environment?: string
  baseUrl?: string
  currency?: string
  missingSecrets: string[]
} {
  const requiredSecrets = [
    'MTN_MOMO_SUBSCRIPTION_KEY',
    'MTN_MOMO_API_USER_ID', 
    'MTN_MOMO_API_KEY',
    'MTN_MOMO_TARGET_ENVIRONMENT',
    'MTN_MOMO_BASE_URL'
  ]

  const missingSecrets: string[] = []
  const config: Record<string, string> = {}

  for (const secret of requiredSecrets) {
    const value = sanitizeSecret(Deno.env.get(secret))
    if (!value) {
      missingSecrets.push(secret)
    } else {
      config[secret] = value
    }
  }

  return {
    hasCredentials: missingSecrets.length === 0,
    environment: config.MTN_MOMO_TARGET_ENVIRONMENT,
    baseUrl: config.MTN_MOMO_BASE_URL,
    currency: sanitizeSecret(Deno.env.get('MTN_MOMO_CURRENCY')),
    missingSecrets
  }
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Helper function to create response with CORS
    const createResponse = (data: any, status: number = 200) => {
      return new Response(JSON.stringify(data), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Verify user authentication
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return createResponse({ error: 'Authorization header required' }, 401)
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token)
    
    if (authError || !user) {
      return createResponse({ error: 'Invalid authorization token' }, 401)
    }

    // Check if user is super admin (only super admins can manage platform credentials)
    const { data: isSuperAdmin } = await supabaseClient.rpc('is_super_admin', { 
      _user_id: user.id 
    })

    if (!isSuperAdmin) {
      return createResponse({ 
        error: 'Insufficient permissions',
        details: 'Only super administrators can manage platform MTN MoMo credentials'
      }, 403)
    }

    if (req.method === 'GET') {
      // Get current environment configuration
      const config = getCurrentEnvironmentConfig()
      return createResponse({
        success: true,
        data: config
      })
    }

    if (req.method === 'POST') {
      const body: SetupRequest = await req.json()

      switch (body.action) {
        case 'get_current':
          const config = getCurrentEnvironmentConfig()
          return createResponse({
            success: true,
            data: config
          })

        case 'test':
          if (!body.credentials) {
            return createResponse({ 
              error: 'Credentials required for testing' 
            }, 400)
          }

          const testResult = await testMTNConnection(body.credentials)
          return createResponse({
            success: testResult.success,
            data: testResult
          })

        case 'save':
          if (!body.credentials) {
            return createResponse({ 
              error: 'Credentials required for saving' 
            }, 400)
          }

          // First test the credentials
          const testBeforeSave = await testMTNConnection(body.credentials)
          if (!testBeforeSave.success) {
            return createResponse({
              success: false,
              error: 'Credentials test failed',
              data: testBeforeSave
            })
          }

          // Generate setup commands
          const saveResult = await saveCredentialsAsSecrets(body.credentials)
          return createResponse({
            success: saveResult.success,
            data: saveResult
          })

        default:
          return createResponse({ 
            error: 'Invalid action. Use: get_current, test, or save' 
          }, 400)
      }
    }

    return createResponse({ error: 'Method not allowed' }, 405)

  } catch (error) {
    console.error('MTN setup function error:', error)
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})