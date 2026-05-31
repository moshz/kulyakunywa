#!/bin/bash

# Deploy subscription payment edge function to Supabase
echo "Deploying subscription-payment edge function..."

# Check if supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "Error: Supabase CLI is not installed. Please install it first."
    echo "Visit: https://supabase.com/docs/guides/cli"
    exit 1
fi

# Deploy the function
supabase functions deploy subscription-payment --project-ref hoaqfdqjjwmqvazwoivj

if [ $? -eq 0 ]; then
    echo "✅ Edge function deployed successfully!"
    echo "🔗 Function URL: https://hoaqfdqjjwmqvazwoivj.supabase.co/functions/v1/subscription-payment"
    echo ""
    echo "Test the function with:"
    echo "curl -X GET https://hoaqfdqjjwmqvazwoivj.supabase.co/functions/v1/subscription-payment/health"
else
    echo "❌ Deployment failed!"
    exit 1
fi