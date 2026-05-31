# MTN MoMo API Setup Guide

This guide will help you properly configure MTN MoMo API credentials for production use.

## Prerequisites

1. MTN MoMo Developer Account
2. Approved Collections Product
3. Supabase Project with Edge Functions

## Step 1: MTN MoMo Developer Portal Setup

### 1.1 Create Developer Account
1. Go to [MTN MoMo Developer Portal](https://momodeveloper.mtn.com/)
2. Sign up for a developer account
3. Complete the verification process

### 1.2 Subscribe to Collections Product
1. Navigate to Products → Collections
2. Subscribe to the Collections API
3. Choose your environment (Sandbox for testing, Production for live)
4. Note down your **Subscription Key** (Ocp-Apim-Subscription-Key)

### 1.3 Create API User (Collections)
1. Go to Collections → API Users
2. Click "Create API User"
3. Provide a callback host (e.g., `https://yourdomain.com`)
4. Save the **API User ID** (UUID format)
5. Generate and save the **API Key** (shown only once!)

## Step 2: Environment Configuration

### 2.1 For Sandbox Testing
```bash
# Supabase Edge Function Secrets
MTN_MOMO_SUBSCRIPTION_KEY=your_sandbox_subscription_key
MTN_MOMO_API_USER_ID=your_sandbox_api_user_uuid
MTN_MOMO_API_KEY=your_sandbox_api_key
MTN_MOMO_TARGET_ENVIRONMENT=sandbox
MTN_MOMO_BASE_URL=https://sandbox.momodeveloper.mtn.com
MTN_MOMO_CURRENCY=EUR
MTN_MOMO_SANDBOX_AMOUNT_EUR=1
```

### 2.2 For Production
```bash
# Supabase Edge Function Secrets
MTN_MOMO_SUBSCRIPTION_KEY=your_production_subscription_key
MTN_MOMO_API_USER_ID=your_production_api_user_uuid
MTN_MOMO_API_KEY=your_production_api_key
MTN_MOMO_TARGET_ENVIRONMENT=mtnuganda
MTN_MOMO_BASE_URL=https://proxy.momoapi.mtn.com
MTN_MOMO_CURRENCY=UGX
```

## Step 3: Setting Supabase Secrets

### 3.1 Using Supabase CLI
```bash
# Set secrets for your edge function
supabase secrets set MTN_MOMO_SUBSCRIPTION_KEY=your_key
supabase secrets set MTN_MOMO_API_USER_ID=your_uuid
supabase secrets set MTN_MOMO_API_KEY=your_api_key
supabase secrets set MTN_MOMO_TARGET_ENVIRONMENT=mtnuganda
supabase secrets set MTN_MOMO_BASE_URL=https://proxy.momoapi.mtn.com
```

### 3.2 Using Supabase Dashboard
1. Go to your Supabase project dashboard
2. Navigate to Edge Functions
3. Select your `subscription-payment` function
4. Go to Settings → Secrets
5. Add each environment variable

## Step 4: Testing Your Setup

### 4.1 Test Credentials
Use the debug panel in your billing page to test the connection:

1. Go to Billing page
2. Click "Show Debug Panel"
3. Enter your credentials
4. Click "Test MTN MoMo Connection"

### 4.2 Expected Results
- **Success**: Shows account balance
- **Failure**: Shows specific error message

## Common Issues and Solutions

### Issue 1: "Access denied due to invalid subscription key"
**Cause**: Wrong subscription key or using sandbox key with production URL
**Solution**: 
- Verify subscription key from Collections product
- Ensure environment matches (sandbox vs production)

### Issue 2: "invalid_client" error
**Cause**: Wrong API User ID or API Key
**Solution**:
- Use Collections API User UUID (not email)
- Use Collections API Key (not subscription key)
- Ensure both belong to same Collections product

### Issue 3: HTML response instead of JSON
**Cause**: Using developer portal URL for API calls
**Solution**:
- Production: Use `https://proxy.momoapi.mtn.com`
- Sandbox: Use `https://sandbox.momodeveloper.mtn.com`
- Never use `momodeveloper.mtn.com` for API calls

### Issue 4: "Target environment not found"
**Cause**: Wrong target environment value
**Solution**:
- Production: Use `mtnuganda`
- Sandbox: Use `sandbox`

## Step 5: Production Checklist

Before going live, ensure:

- [ ] Production Collections subscription is active
- [ ] Production API User is created and approved
- [ ] All credentials are from the same Collections product
- [ ] Environment variables are set correctly
- [ ] Test connection shows success with account balance
- [ ] Phone number format is correct (256XXXXXXXXX)

## Security Best Practices

1. **Never commit credentials to code**
2. **Use environment variables/secrets only**
3. **Rotate API keys regularly**
4. **Monitor API usage and limits**
5. **Use HTTPS for all callbacks**

## Support

If you continue to have issues:

1. Check MTN MoMo Developer Portal documentation
2. Contact MTN MoMo support with your subscription details
3. Verify your Collections product status and limits
4. Test with sandbox first before production

## Testing Phone Numbers (Sandbox Only)

For sandbox testing, use these MTN virtual numbers:
- `46733123450` - Success
- `46733123451` - Rejected
- `46733123452` - Timeout
- `46733123453` - Ongoing
- `46733123454` - Failed