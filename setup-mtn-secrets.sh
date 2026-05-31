#!/bin/bash

# MTN MoMo Supabase Secrets Setup Script
# This script helps you set up MTN MoMo API credentials in Supabase Edge Functions

echo "🚀 MTN MoMo Supabase Secrets Setup"
echo "=================================="
echo ""

# Check if supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI is not installed. Please install it first:"
    echo "   npm install -g supabase"
    echo "   Or visit: https://supabase.com/docs/guides/cli"
    exit 1
fi

echo "📋 Please provide your MTN MoMo API credentials:"
echo ""

# Get environment type
echo "🌍 Select environment:"
echo "1) Production (mtnuganda)"
echo "2) Sandbox (testing)"
read -p "Enter choice (1 or 2): " env_choice

if [ "$env_choice" = "1" ]; then
    TARGET_ENV="mtnuganda"
    BASE_URL="https://proxy.momoapi.mtn.com"
    CURRENCY="UGX"
    echo "✅ Production environment selected"
elif [ "$env_choice" = "2" ]; then
    TARGET_ENV="sandbox"
    BASE_URL="https://sandbox.momodeveloper.mtn.com"
    CURRENCY="EUR"
    echo "✅ Sandbox environment selected"
else
    echo "❌ Invalid choice. Exiting."
    exit 1
fi

echo ""

# Get credentials
read -p "🔑 Enter your MTN MoMo Subscription Key: " -s SUBSCRIPTION_KEY
echo ""
read -p "👤 Enter your API User ID (UUID): " API_USER_ID
read -p "🔐 Enter your API Key: " -s API_KEY
echo ""

# Validate inputs
if [ -z "$SUBSCRIPTION_KEY" ] || [ -z "$API_USER_ID" ] || [ -z "$API_KEY" ]; then
    echo "❌ All fields are required. Please try again."
    exit 1
fi

# Validate UUID format for API User ID
if [[ ! $API_USER_ID =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]]; then
    echo "⚠️  Warning: API User ID doesn't look like a valid UUID"
    read -p "Continue anyway? (y/N): " continue_choice
    if [ "$continue_choice" != "y" ] && [ "$continue_choice" != "Y" ]; then
        echo "❌ Aborted."
        exit 1
    fi
fi

echo ""
echo "🔧 Setting up Supabase secrets..."

# Set the secrets
supabase secrets set MTN_MOMO_SUBSCRIPTION_KEY="$SUBSCRIPTION_KEY"
supabase secrets set MTN_MOMO_API_USER_ID="$API_USER_ID"
supabase secrets set MTN_MOMO_API_KEY="$API_KEY"
supabase secrets set MTN_MOMO_TARGET_ENVIRONMENT="$TARGET_ENV"
supabase secrets set MTN_MOMO_BASE_URL="$BASE_URL"
supabase secrets set MTN_MOMO_CURRENCY="$CURRENCY"

if [ "$TARGET_ENV" = "sandbox" ]; then
    supabase secrets set MTN_MOMO_SANDBOX_AMOUNT_EUR="1"
fi

echo ""
echo "✅ Secrets have been set successfully!"
echo ""
echo "📝 Summary:"
echo "   Environment: $TARGET_ENV"
echo "   Base URL: $BASE_URL"
echo "   Currency: $CURRENCY"
echo "   API User ID: $API_USER_ID"
echo ""
echo "🧪 Next steps:"
echo "1. Deploy your edge function: supabase functions deploy subscription-payment"
echo "2. Test the connection using the debug panel in your billing page"
echo "3. Try a test payment with a small amount"
echo ""
echo "📚 For troubleshooting, see: MTN_MOMO_SETUP_GUIDE.md"