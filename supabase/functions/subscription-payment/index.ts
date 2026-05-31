import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-requested-with',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE',
  'Access-Control-Max-Age': '86400',
}

interface MTNMoMoPaymentRequest {
  amount: string
  currency: string
  externalId: string
  payer: {
    partyIdType: string
    partyId: string
  }
  payerMessage: string
  payeeNote: string
  callbackUrl?: string
}

interface MTNMoMoConfig {
  subscriptionKey: string
  apiUserId: string
  apiKey: string
  targetEnvironment: string
  baseUrl: string
  currency: string
}

/** Live Collections API host (not the developer portal). See MTN MoMo production configuration docs. */
const MTN_PRODUCTION_BASE_URL = 'https://proxy.momoapi.mtn.com'
const MTN_PRODUCTION_TARGET = 'mtnuganda'
const MTN_SANDBOX_BASE_URL = 'https://sandbox.momodeveloper.mtn.com'
/** Portal-only hosts — API calls here return HTML 404 pages, not JSON. */
const MTN_PORTAL_HOSTS = new Set([
  'momodeveloper.mtn.com',
  'www.momodeveloper.mtn.com',
  'momoapi.mtn.com',
  'www.momoapi.mtn.com',
])
const MTN_SANDBOX_TARGET = 'sandbox'
const AIRTEL_PRODUCTION_BASE_URL = 'https://openapi.airtel.africa'
const AIRTEL_SANDBOX_BASE_URL = 'https://openapiuat.airtel.africa'

/** Strip whitespace/quotes — common when pasting Supabase secrets. */
function sanitizeSecret(value: string | undefined | null): string {
  return (value ?? '').trim().replace(/^['"]|['"]$/g, '')
}

function isMtnSandboxConfig(config: { baseUrl: string; targetEnvironment: string }): boolean {
  return config.targetEnvironment === MTN_SANDBOX_TARGET || config.baseUrl.includes('sandbox.momodeveloper')
}

function normalizeMtnBaseUrl(raw: string): string {
  let url = sanitizeSecret(raw) || MTN_PRODUCTION_BASE_URL
  url = url.replace(/\/+$/, '')
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (MTN_PORTAL_HOSTS.has(host)) {
      console.warn(`MTN base URL ${url} is the developer portal; using ${MTN_PRODUCTION_BASE_URL} for API calls`)
      return MTN_PRODUCTION_BASE_URL
    }
  } catch {
    return MTN_PRODUCTION_BASE_URL
  }
  return url
}

/** MTN Uganda production: mtnuganda + proxy.momoapi.mtn.com. Sandbox: sandbox + sandbox host. */
function normalizeMtnTargetEnvironment(raw: string, baseUrl: string): string {
  const v = sanitizeSecret(raw).toLowerCase()
  if (v === MTN_SANDBOX_TARGET || baseUrl.includes('sandbox.momodeveloper')) return MTN_SANDBOX_TARGET
  if (v === MTN_PRODUCTION_TARGET || v === 'production' || v === 'live' || v === 'prod') return MTN_PRODUCTION_TARGET
  return baseUrl.includes('sandbox') ? MTN_SANDBOX_TARGET : MTN_PRODUCTION_TARGET
}

function resolveMtnCurrency(baseUrl: string, targetEnvironment: string): string {
  const override = sanitizeSecret(Deno.env.get('MTN_MOMO_CURRENCY'))
  if (override) return override.toUpperCase()
  return isMtnSandboxConfig({ baseUrl, targetEnvironment }) ? 'EUR' : 'UGX'
}

function formatMtnCollectionAmount(amountUgx: string | number, currency: string): string {
  if (currency === 'EUR') {
    return sanitizeSecret(Deno.env.get('MTN_MOMO_SANDBOX_AMOUNT_EUR')) || '1'
  }
  return String(Math.max(1, Math.round(Number(amountUgx) || 0)))
}

function prepareMtnConfig(
  input: Omit<MTNMoMoConfig, 'currency'> & { currency?: string }
): MTNMoMoConfig {
  const baseUrl = normalizeMtnBaseUrl(input.baseUrl)
  const targetEnvironment = normalizeMtnTargetEnvironment(input.targetEnvironment, baseUrl)
  const currency = input.currency
    ? sanitizeSecret(input.currency).toUpperCase()
    : resolveMtnCurrency(baseUrl, targetEnvironment)
  return {
    subscriptionKey: sanitizeSecret(input.subscriptionKey),
    apiUserId: sanitizeSecret(input.apiUserId),
    apiKey: sanitizeSecret(input.apiKey),
    targetEnvironment,
    baseUrl,
    currency,
  }
}

type NormalizedPaymentStatus = 'PENDING' | 'SUCCESSFUL' | 'FAILED'

function mapMtnCollectionStatus(
  data: {
    status?: string
    amount?: string
    currency?: string
    financialTransactionId?: string
    externalId?: string
    payer?: { partyIdType: string; partyId: string }
    reason?: { code: string; message: string }
  },
  config: MTNMoMoConfig
) {
  const mtnStatus = String(data.status ?? 'PENDING').toUpperCase()
  const isSandbox = isMtnSandboxConfig(config)
  const finId = data.financialTransactionId?.trim() || undefined
  let status: NormalizedPaymentStatus = 'PENDING'
  let statusMessage = isSandbox
    ? 'Sandbox mode: use MTN virtual test MSISDNs or switch secrets to production for real prompts.'
    : 'Check your phone and approve the MoMo request with your PIN.'

  if (mtnStatus === 'SUCCESSFUL') {
    if (finId) {
      status = 'SUCCESSFUL'
      statusMessage = 'MTN confirmed the payment.'
    } else {
      status = 'PENDING'
      statusMessage = 'Waiting for MTN to confirm settlement.'
    }
  } else if (['FAILED', 'REJECTED', 'CANCELLED', 'EXPIRED'].includes(mtnStatus)) {
    status = 'FAILED'
    statusMessage = data.reason?.message ?? `Payment ${mtnStatus.toLowerCase()}.`
  }

  return {
    status,
    mtnStatus,
    statusMessage,
    amount: String(data.amount ?? ''),
    currency: String(data.currency ?? config.currency),
    financialTransactionId: finId,
    externalId: String(data.externalId ?? ''),
    payer: data.payer ?? { partyIdType: 'MSISDN', partyId: '' },
    reason: data.reason,
    isSandbox,
  }
}

function mtnBasicAuth(apiUserId: string, apiKey: string): string {
  const raw = `${apiUserId}:${apiKey}`
  const bytes = new TextEncoder().encode(raw)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

const MTN_INVALID_CLIENT_HELP =
  'MTN rejected API User ID / API Key (invalid_client). Use the Collections API User UUID and the API Key shown once when you created that user — not the Subscription Key in Basic auth. Subscription Key goes in Ocp-Apim-Subscription-Key. Ensure all three belong to the same Collections product and sandbox vs production URLs match.'

interface AirtelMoneyConfig {
  clientId: string
  clientSecret: string
  baseUrl: string
}

function mapAirtelStatus(code: string): string {
  if (code === 'TS') return 'SUCCESSFUL'
  if (code === 'TF') return 'FAILED'
  return 'PENDING'
}

class AirtelMoneyService {
  private config: AirtelMoneyConfig
  private accessToken: string | null = null
  private tokenExpiry = 0

  constructor(config: AirtelMoneyConfig) {
    this.config = config
  }

  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken
    }

    const response = await fetch(`${this.config.baseUrl}/auth/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        grant_type: 'client_credentials',
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Airtel auth failed: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    this.accessToken = data.access_token
    this.tokenExpiry = Date.now() + ((data.expires_in ?? 3600) - 300) * 1000
    return this.accessToken
  }

  async testAuth(): Promise<void> {
    await this.getAccessToken()
  }

  async requestToPay(params: {
    reference: string
    msisdn: string
    amount: number
    transactionId: string
  }): Promise<{ referenceId: string; status: string }> {
    const accessToken = await this.getAccessToken()

    const response = await fetch(`${this.config.baseUrl}/merchant/v1/payments/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Country': 'UG',
        'X-Currency': 'UGX',
      },
      body: JSON.stringify({
        reference: params.reference,
        subscriber: {
          country: 'UG',
          currency: 'UGX',
          msisdn: params.msisdn,
        },
        transaction: {
          amount: params.amount,
          country: 'UG',
          currency: 'UGX',
          id: params.transactionId,
        },
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Airtel payment request failed: ${response.status} - ${errorText}`)
    }

    return { referenceId: params.transactionId, status: 'PENDING' }
  }

  async getTransactionStatus(transactionId: string): Promise<{
    status: string
    amount: string
    currency: string
    financialTransactionId?: string
    externalId: string
    reason?: { code: string; message: string }
  }> {
    const accessToken = await this.getAccessToken()

    const response = await fetch(
      `${this.config.baseUrl}/standard/v1/payments/${transactionId}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'X-Country': 'UG',
          'X-Currency': 'UGX',
        },
      }
    )

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Airtel status check failed: ${response.status} - ${errorText}`)
    }

    const data = await response.json()
    const airtelCode = data?.data?.transaction?.status ?? 'TIP'
    const mapped = mapAirtelStatus(airtelCode)

    return {
      status: mapped,
      amount: String(data?.data?.transaction?.amount ?? ''),
      currency: 'UGX',
      financialTransactionId: data?.data?.transaction?.airtel_money_id ?? transactionId,
      externalId: transactionId,
      reason:
        mapped === 'FAILED'
          ? {
              code: airtelCode,
              message: data?.status?.message ?? 'Payment failed',
            }
          : undefined,
    }
  }
}

class MTNMoMoService {
  private config: MTNMoMoConfig
  private accessToken: string | null = null
  private tokenExpiry: number = 0

  constructor(config: MTNMoMoConfig) {
    this.config = prepareMtnConfig(config)
  }

  async testAuth(): Promise<void> {
    await this.getAccessToken()
  }

  private async getAccessToken(): Promise<string> {
    // Check if we have a valid token
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken
    }

    try {
      if (!this.config.subscriptionKey || !this.config.apiUserId || !this.config.apiKey) {
        throw new Error('MTN credentials incomplete (subscription key, API user ID, and API key required)')
      }

      const credentials = mtnBasicAuth(this.config.apiUserId, this.config.apiKey)
      const tokenUrl = `${this.config.baseUrl}/collection/token/`

      console.log('MTN token request:', {
        tokenUrl,
        targetEnvironment: this.config.targetEnvironment,
        apiUserIdLength: this.config.apiUserId.length,
        apiKeyLength: this.config.apiKey.length,
        subscriptionKeyLength: this.config.subscriptionKey.length,
      })

      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Ocp-Apim-Subscription-Key': this.config.subscriptionKey,
          'X-Target-Environment': this.config.targetEnvironment,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      })

      if (!response.ok) {
        const errorText = await response.text()
        const isHtml =
          errorText.trimStart().startsWith('<!DOCTYPE') ||
          errorText.includes('<html') ||
          errorText.includes('Developer portal')
        if (isHtml) {
          throw new Error(
            `Failed to get access token: ${response.status}. MTN returned the developer portal (HTML), not the API. ` +
              `Set MTN_MOMO_BASE_URL to ${MTN_PRODUCTION_BASE_URL} for production (not momodeveloper.mtn.com). ` +
              `Sandbox must use ${MTN_SANDBOX_BASE_URL}.`
          )
        }
        const isInvalidClient = response.status === 401 && errorText.includes('invalid_client')
        const hint = isInvalidClient ? ` ${MTN_INVALID_CLIENT_HELP}` : ''
        throw new Error(`Failed to get access token: ${response.status} - ${errorText}${hint}`)
      }

      const data = await response.json()
      this.accessToken = data.access_token
      // Set expiry to 5 minutes before actual expiry for safety
      this.tokenExpiry = Date.now() + ((data.expires_in - 300) * 1000)
      return this.accessToken
    } catch (error) {
      console.error('Error getting access token:', error)
      throw new Error(`Authentication failed: ${error.message}`)
    }
  }

  async requestToPay(paymentRequest: MTNMoMoPaymentRequest): Promise<{
    referenceId: string
    status: string
  }> {
    try {
      const accessToken = await this.getAccessToken()
      const referenceId = crypto.randomUUID()

      const response = await fetch(`${this.config.baseUrl}/collection/v1_0/requesttopay`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'X-Reference-Id': referenceId,
          'X-Target-Environment': this.config.targetEnvironment,
          'Ocp-Apim-Subscription-Key': this.config.subscriptionKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(paymentRequest)
      })

      if (!response.ok) {
        const errorText = await response.text()
        console.error('MTN MoMo API Error:', {
          status: response.status,
          statusText: response.statusText,
          body: errorText
        })
        throw new Error(`Payment request failed: ${response.status} - ${errorText}`)
      }

      return {
        referenceId,
        status: 'PENDING'
      }
    } catch (error) {
      console.error('Error in requestToPay:', error)
      throw error
    }
  }

  async getTransactionStatus(referenceId: string): Promise<{
    status: string
    amount: string
    currency: string
    financialTransactionId?: string
    externalId: string
    payer: {
      partyIdType: string
      partyId: string
    }
    payerMessage?: string
    payeeNote?: string
    reason?: {
      code: string
      message: string
    }
  }> {
    try {
      const accessToken = await this.getAccessToken()

      const response = await fetch(`${this.config.baseUrl}/collection/v1_0/requesttopay/${referenceId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'X-Target-Environment': this.config.targetEnvironment,
          'Ocp-Apim-Subscription-Key': this.config.subscriptionKey,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Failed to get transaction status: ${response.status} - ${errorText}`)
      }

      const raw = await response.json()
      return mapMtnCollectionStatus(raw, this.config)
    } catch (error) {
      console.error('Error getting transaction status:', error)
      throw error
    }
  }

  async getAccountBalance(): Promise<{
    availableBalance: string
    currency: string
  }> {
    try {
      const accessToken = await this.getAccessToken()

      const response = await fetch(`${this.config.baseUrl}/collection/v1_0/account/balance`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'X-Target-Environment': this.config.targetEnvironment,
          'Ocp-Apim-Subscription-Key': this.config.subscriptionKey,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Failed to get account balance: ${response.status} - ${errorText}`)
      }

      return await response.json()
    } catch (error) {
      console.error('Error getting account balance:', error)
      throw error
    }
  }
}

serve(async (req) => {
  // Handle CORS preflight requests first
  if (req.method === 'OPTIONS') {
    return new Response(null, { 
      status: 200,
      headers: corsHeaders
    })
  }

  try {
    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { pathname } = new URL(req.url)

    // Add error logging for debugging
    console.log(`Request: ${req.method} ${pathname}`)
    console.log('Headers:', Object.fromEntries(req.headers.entries()))

    // Helper function to create error response with CORS headers
    const createErrorResponse = (message: string, status: number = 500, details?: string) => {
      console.error(`Error ${status}: ${message}`, details ? `Details: ${details}` : '')
      return new Response(
        JSON.stringify({ 
          error: message, 
          details: details || undefined,
          timestamp: new Date().toISOString()
        }),
        { 
          status, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Helper function to create success response with CORS headers
    const createSuccessResponse = (data: any, status: number = 200) => {
      return new Response(
        JSON.stringify(data),
        { 
          status, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    const isSuperAdminUser = async (userId: string): Promise<boolean> => {
      const { data, error } = await supabaseClient.rpc('is_super_admin', { _user_id: userId })
      if (error) {
        console.error('is_super_admin error:', error)
        return false
      }
      return !!data
    }

    /** Workspace admin/manager or platform super-admin may initiate subscription MoMo payments. */
    const canManageSubscriptionBilling = async (
      userId: string,
      tenantId: string
    ): Promise<{ allowed: boolean; reason?: string }> => {
      if (await isSuperAdminUser(userId)) {
        return { allowed: true }
      }

      const { data: member, error: memberError } = await supabaseClient
        .from('members')
        .select('role')
        .eq('user_id', userId)
        .eq('tenant_id', tenantId)
        .eq('status', 'active')
        .maybeSingle()

      if (memberError) {
        console.error('Member lookup error:', memberError)
        return { allowed: false, reason: 'Could not verify workspace membership.' }
      }

      if (!member) {
        return {
          allowed: false,
          reason:
            'You are not an active member of this workspace. Sign in as the venue admin who owns this business, or ask them to upgrade.',
        }
      }

      if (['admin', 'manager'].includes(member.role)) {
        return { allowed: true }
      }

      const { data: isAdmin } = await supabaseClient.rpc('has_role', {
        _user_id: userId,
        _tenant_id: tenantId,
        _role: 'admin',
      })
      const { data: isManager } = await supabaseClient.rpc('has_role', {
        _user_id: userId,
        _tenant_id: tenantId,
        _role: 'manager',
      })

      if (isAdmin || isManager) {
        return { allowed: true }
      }

      return {
        allowed: false,
        reason: `Your role (${member.role}) cannot manage billing. Use an account with the Admin role for this venue.`,
      }
    }

    const platformMtnFromEnv = (): MTNMoMoConfig | null => {
      const subscriptionKey = sanitizeSecret(Deno.env.get('MTN_MOMO_SUBSCRIPTION_KEY'))
      const apiUserId = sanitizeSecret(Deno.env.get('MTN_MOMO_API_USER_ID'))
      const apiKey = sanitizeSecret(Deno.env.get('MTN_MOMO_API_KEY'))
      if (!subscriptionKey || !apiUserId || !apiKey) return null
      return prepareMtnConfig({
        subscriptionKey,
        apiUserId,
        apiKey,
        targetEnvironment: Deno.env.get('MTN_MOMO_TARGET_ENVIRONMENT') || MTN_PRODUCTION_TARGET,
        baseUrl: Deno.env.get('MTN_MOMO_BASE_URL') || MTN_PRODUCTION_BASE_URL,
      })
    }

    const platformAirtelFromEnv = (): AirtelMoneyConfig | null => {
      const clientId = sanitizeSecret(Deno.env.get('AIRTEL_CLIENT_ID'))
      const clientSecret = sanitizeSecret(Deno.env.get('AIRTEL_CLIENT_SECRET'))
      if (!clientId || !clientSecret) return null
      const baseUrl = sanitizeSecret(Deno.env.get('AIRTEL_BASE_URL')) || AIRTEL_PRODUCTION_BASE_URL
      return {
        clientId,
        clientSecret,
        baseUrl,
      }
    }

    const getMTNConfig = async (userId: string): Promise<MTNMoMoConfig> => {
      const platform = platformMtnFromEnv()
      if (platform) {
        console.log('Using platform MTN MoMo credentials from environment')
        return platform
      }
      return await getUserMTNConfig(userId)
    }

    const getAirtelConfig = async (userId: string): Promise<AirtelMoneyConfig> => {
      const platform = platformAirtelFromEnv()
      if (platform) {
        console.log('Using platform Airtel credentials from environment')
        return platform
      }
      return await getUserAirtelConfig(userId)
    }

    const getUserAirtelConfig = async (userId: string): Promise<AirtelMoneyConfig> => {
      try {
        const { data: config, error } = await supabaseClient
          .from('airtel_money_config')
          .select('*')
          .eq('user_id', userId)
          .eq('is_active', true)
          .single()

        if (error || !config) {
          throw new Error(
            'Airtel Money not configured. Set AIRTEL_CLIENT_ID and AIRTEL_CLIENT_SECRET in Supabase Edge Function secrets, or save credentials in Settings → Subscription payments.'
          )
        }

        return {
          clientId: config.client_id_encrypted,
          clientSecret: config.client_secret_encrypted,
          baseUrl: config.base_url,
        }
      } catch (error) {
        console.error('Error getting Airtel config:', error)
        throw error
      }
    }

    // Helper function to get user's MTN MoMo configuration
    const getUserMTNConfig = async (userId: string): Promise<MTNMoMoConfig> => {
      try {
        const { data: config, error } = await supabaseClient
          .from('mtn_momo_config')
          .select('*')
          .eq('user_id', userId)
          .eq('is_active', true)
          .single()

        if (error) {
          console.error('MTN config query error:', error)
          throw new Error(
            'MTN MoMo not configured. Set MTN_MOMO_* secrets on the subscription-payment function, or save credentials in Settings → Subscription payments.'
          )
        }

        if (!config) {
          throw new Error(
            'MTN MoMo not configured. Set MTN_MOMO_* secrets on the subscription-payment function, or save credentials in Settings → Subscription payments.'
          )
        }

        return prepareMtnConfig({
          subscriptionKey: config.subscription_key_encrypted,
          apiUserId: config.api_user_id_encrypted,
          apiKey: config.api_key_encrypted,
          targetEnvironment: config.target_environment,
          baseUrl: config.base_url,
        })
      } catch (error) {
        console.error('Error getting MTN config:', error)
        throw error
      }
    }

    // Helper function to get user ID from authorization header
    const getUserIdFromAuth = async (): Promise<string> => {
      try {
        const authHeader = req.headers.get('Authorization')
        if (!authHeader) {
          throw new Error('Authorization header required')
        }

        const token = authHeader.replace('Bearer ', '')
        const { data: { user }, error } = await supabaseClient.auth.getUser(token)

        if (error) {
          console.error('Auth error:', error)
          throw new Error('Invalid authorization token')
        }

        if (!user) {
          throw new Error('User not found')
        }

        return user.id
      } catch (error) {
        console.error('Error getting user from auth:', error)
        throw error
      }
    }

    // Route: GET /subscription-payment/health - Health check
    if (req.method === 'GET' && pathname === '/subscription-payment/health') {
      return createSuccessResponse({
        success: true,
        message: 'Subscription payment service is healthy',
        timestamp: new Date().toISOString(),
        environment: Deno.env.get('DENO_DEPLOYMENT_ID') ? 'production' : 'development'
      })
    }

    // Route: POST /subscription-payment - Initiate subscription payment
    if (req.method === 'POST' && pathname === '/subscription-payment') {
      try {
        const requestBody = await req.json()
        console.log('Payment request received:', { ...requestBody, phone_number: '***masked***' })

        const {
          tenant_id,
          plan_id,
          payment_amount,
          phone_number,
          payment_method,
          momo_provider = 'mtn',
          payer_message,
          payee_note,
          invoice_number
        } = requestBody

        // Validate required fields
        if (!tenant_id || !plan_id || !payment_amount || !phone_number || !invoice_number) {
          return createErrorResponse('Missing required fields', 400)
        }

        // Get user ID from auth
        const userId = await getUserIdFromAuth()
        console.log('User authenticated:', userId)

        const access = await canManageSubscriptionBilling(userId, tenant_id)
        if (!access.allowed) {
          return createErrorResponse('Insufficient permissions', 403, access.reason)
        }

        console.log('User permissions verified for tenant:', tenant_id)

        // Validate phone number format (Uganda: 256XXXXXXXXX)
        const phoneRegex = /^256[0-9]{9}$/
        const cleanPhone = phone_number.replace(/[\s\-\+]/g, '')
        if (!phoneRegex.test(cleanPhone)) {
          return createErrorResponse('Invalid phone number format. Use format: 256XXXXXXXXX', 400)
        }

        const provider = momo_provider === 'airtel' ? 'airtel' : 'mtn'
        const externalId = `${invoice_number}-${Date.now()}`
        let paymentResult: { referenceId: string; status: string }
        let payerMessage = payer_message || `Subscription payment for ${plan_id} plan`
        let payeeNote = payee_note || `BarFlow ${plan_id} subscription payment`
        let paymentIsSandbox = false
        let paymentCurrency: string | undefined
        let paymentSandboxNote: string | undefined

        if (provider === 'airtel') {
          const airtelConfig = await getAirtelConfig(userId)
          const airtelService = new AirtelMoneyService(airtelConfig)
          const transactionId = crypto.randomUUID()
          const localMsisdn = cleanPhone.startsWith('256') ? cleanPhone.slice(3) : cleanPhone

          console.log('Initiating Airtel payment:', { externalId, amount: payment_amount })

          paymentResult = await airtelService.requestToPay({
            reference: externalId,
            msisdn: localMsisdn,
            amount: parseFloat(payment_amount),
            transactionId,
          })
        } else {
          const mtnConfig = await getMTNConfig(userId)
          const mtnService = new MTNMoMoService(mtnConfig)
          const mtnAmount = formatMtnCollectionAmount(payment_amount, mtnConfig.currency)
          const callbackUrl = sanitizeSecret(Deno.env.get('MTN_MOMO_CALLBACK_URL')) || undefined

          const paymentRequest: MTNMoMoPaymentRequest = {
            amount: mtnAmount,
            currency: mtnConfig.currency,
            externalId,
            payer: {
              partyIdType: 'MSISDN',
              partyId: cleanPhone,
            },
            payerMessage,
            payeeNote,
            callbackUrl,
          }

          console.log('Initiating MTN payment:', {
            externalId,
            amountUgx: payment_amount,
            mtnAmount,
            currency: mtnConfig.currency,
            targetEnvironment: mtnConfig.targetEnvironment,
            baseUrl: mtnConfig.baseUrl,
          })
          paymentResult = await mtnService.requestToPay(paymentRequest)

          paymentIsSandbox = isMtnSandboxConfig(mtnConfig)
          paymentCurrency = mtnConfig.currency
          paymentSandboxNote = paymentIsSandbox
            ? 'MTN sandbox: use virtual test MSISDNs (see Billing). Production secrets send a real phone prompt.'
            : undefined
        }

        // Store payment record in database with PENDING status
        const { data: paymentRecord, error: dbError } = await supabaseClient
          .from('subscription_payments')
          .insert({
            tenant_id,
            plan_id,
            payment_amount: parseFloat(payment_amount),
            payment_method,
            momo_provider: provider,
            payment_status: 'PENDING',
            reference_number: paymentResult.referenceId,
            external_id: externalId,
            phone_number: cleanPhone,
            payer_message: payerMessage,
            payee_note: payeeNote,
            invoice_number,
            payment_date: new Date().toISOString().split('T')[0],
            payment_time: new Date().toTimeString().split(' ')[0],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .select()
          .single()

        if (dbError) {
          console.error('Database error:', dbError)
          return createErrorResponse(`Failed to store payment record: ${dbError.message}`, 500)
        }

        console.log('Payment record created:', paymentRecord.id)

        return createSuccessResponse({
          success: true,
          message: 'Payment initiated successfully',
          data: {
            reference_id: paymentResult.referenceId,
            external_id: externalId,
            status: 'PENDING',
            payment_id: paymentRecord.id,
            is_sandbox: paymentIsSandbox,
            sandbox_note: paymentSandboxNote,
            currency: paymentCurrency,
          }
        })
      } catch (error) {
        console.error('Payment initiation error:', error)
        return createErrorResponse(
          'Payment initiation failed', 
          500, 
          error instanceof Error ? error.message : 'Unknown error'
        )
      }
    }

    // Route: GET /subscription-payment/status/:referenceId - Check payment status
    if (req.method === 'GET' && pathname.startsWith('/subscription-payment/status/')) {
      const referenceId = pathname.split('/').pop()
      if (!referenceId) {
        return createErrorResponse('Reference ID is required', 400)
      }

      try {
        // Get user ID from auth
        const userId = await getUserIdFromAuth()

        // Get payment record to verify access
        const { data: paymentRecord, error: paymentError } = await supabaseClient
          .from('subscription_payments')
          .select('tenant_id, id, momo_provider')
          .eq('reference_number', referenceId)
          .single()

        if (paymentError || !paymentRecord) {
          throw new Error('Payment record not found')
        }

        const access = await canManageSubscriptionBilling(userId, paymentRecord.tenant_id)
        if (!access.allowed) {
          return createErrorResponse('Insufficient permissions', 403, access.reason)
        }

        const provider = paymentRecord.momo_provider === 'airtel' ? 'airtel' : 'mtn'
        let transactionStatus: {
          status: string
          amount: string
          currency: string
          financialTransactionId?: string
          externalId: string
          reason?: { code: string; message: string }
          mtnStatus?: string
          statusMessage?: string
          isSandbox?: boolean
        }

        if (provider === 'airtel') {
          const airtelConfig = await getAirtelConfig(userId)
          const airtelService = new AirtelMoneyService(airtelConfig)
          transactionStatus = await airtelService.getTransactionStatus(referenceId)
          transactionStatus.isSandbox = airtelConfig.baseUrl.includes('openapiuat')
        } else {
          const mtnConfig = await getMTNConfig(userId)
          const mtnService = new MTNMoMoService(mtnConfig)
          transactionStatus = await mtnService.getTransactionStatus(referenceId)
        }

        // Update payment record in database
        const { data: updatedPayment, error: updateError } = await supabaseClient
          .from('subscription_payments')
          .update({
            payment_status: transactionStatus.status,
            financial_transaction_id: transactionStatus.financialTransactionId,
            failure_reason: transactionStatus.reason ? `${transactionStatus.reason.code}: ${transactionStatus.reason.message}` : null,
            updated_at: new Date().toISOString()
          })
          .eq('reference_number', referenceId)
          .select()
          .single()

        if (updateError) {
          console.error('Database update error:', updateError)
        }

        // If payment is successful, process the subscription
        if (transactionStatus.status === 'SUCCESSFUL' && updatedPayment) {
          try {
            await supabaseClient.rpc('process_subscription_payment', {
              _payment_id: updatedPayment.id,
              _financial_transaction_id: transactionStatus.financialTransactionId
            })
          } catch (processError) {
            console.error('Failed to process subscription:', processError)
          }
        } else if (transactionStatus.status === 'FAILED' && updatedPayment) {
          try {
            await supabaseClient.rpc('handle_failed_payment', {
              _payment_id: updatedPayment.id,
              _failure_reason: transactionStatus.reason ? `${transactionStatus.reason.code}: ${transactionStatus.reason.message}` : 'Payment failed'
            })
          } catch (failError) {
            console.error('Failed to handle payment failure:', failError)
          }
        }

        return createSuccessResponse({
          success: true,
          data: {
            reference_id: referenceId,
            status: transactionStatus.status,
            mtn_status: transactionStatus.mtnStatus,
            status_message: transactionStatus.statusMessage,
            is_sandbox: transactionStatus.isSandbox === true,
            amount: transactionStatus.amount,
            currency: transactionStatus.currency,
            financial_transaction_id: transactionStatus.financialTransactionId,
            external_id: transactionStatus.externalId,
            reason: transactionStatus.reason
          }
        })
      } catch (error) {
        console.error('Status check error:', error)
        return createErrorResponse(
          'Failed to check payment status', 
          500, 
          error instanceof Error ? error.message : 'Unknown error'
        )
      }
    }

    // Route: POST /subscription-payment/test-airtel - Test Airtel OAuth
    if (req.method === 'POST' && pathname === '/subscription-payment/test-airtel') {
      try {
        const { client_id, client_secret, base_url } = await req.json()

        if (!client_id || !client_secret) {
          return createErrorResponse('Missing Airtel client_id or client_secret', 400)
        }

        const testService = new AirtelMoneyService({
          clientId: client_id,
          clientSecret: client_secret,
          baseUrl: base_url || AIRTEL_PRODUCTION_BASE_URL,
        })

        await testService.testAuth()

        return createSuccessResponse({
          success: true,
          message: 'Airtel OAuth connection successful',
        })
      } catch (error) {
        return createSuccessResponse({
          success: false,
          error: 'Connection test failed',
          details: error instanceof Error ? error.message : 'Unknown error',
        })
      }
    }

    // Route: POST /subscription-payment/test - Test MTN connection
    if (req.method === 'POST' && pathname === '/subscription-payment/test') {
      try {
        const {
          subscription_key,
          api_user_id,
          api_key,
          target_environment,
          base_url
        } = await req.json()

        // Validate required fields
        if (!subscription_key || !api_user_id || !api_key) {
          return createErrorResponse('Missing required credentials for testing', 400)
        }

        // Create temporary MTN service with provided credentials
        const testConfig = prepareMtnConfig({
          subscriptionKey: subscription_key,
          apiUserId: api_user_id,
          apiKey: api_key,
          targetEnvironment: target_environment || MTN_PRODUCTION_TARGET,
          baseUrl: base_url || MTN_PRODUCTION_BASE_URL,
        })

        const testMtnService = new MTNMoMoService(testConfig)

        // Token first (clearer errors than balance call)
        await testMtnService.testAuth()
        const balance = await testMtnService.getAccountBalance()
        return createSuccessResponse({
          success: true,
          message: 'Connection test successful',
          data: balance
        })
      } catch (error) {
        console.error('Connection test error:', error)
        return createSuccessResponse({
          success: false,
          error: 'Connection test failed',
          details: error instanceof Error ? error.message : 'Unknown error'
        })
      }
    }

    // Route not found
    return createErrorResponse('Route not found', 404)
  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error', 
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})