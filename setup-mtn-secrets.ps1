# MTN MoMo Supabase Secrets Setup Script (PowerShell)
# This script helps you set up MTN MoMo API credentials in Supabase Edge Functions

Write-Host "🚀 MTN MoMo Supabase Secrets Setup" -ForegroundColor Green
Write-Host "==================================" -ForegroundColor Green
Write-Host ""

# Check if supabase CLI is installed
try {
    $null = Get-Command supabase -ErrorAction Stop
} catch {
    Write-Host "❌ Supabase CLI is not installed. Please install it first:" -ForegroundColor Red
    Write-Host "   npm install -g supabase" -ForegroundColor Yellow
    Write-Host "   Or visit: https://supabase.com/docs/guides/cli" -ForegroundColor Yellow
    exit 1
}

Write-Host "📋 Please provide your MTN MoMo API credentials:" -ForegroundColor Cyan
Write-Host ""

# Get environment type
Write-Host "🌍 Select environment:" -ForegroundColor Cyan
Write-Host "1) Production (mtnuganda)" -ForegroundColor White
Write-Host "2) Sandbox (testing)" -ForegroundColor White
$envChoice = Read-Host "Enter choice (1 or 2)"

if ($envChoice -eq "1") {
    $targetEnv = "mtnuganda"
    $baseUrl = "https://proxy.momoapi.mtn.com"
    $currency = "UGX"
    Write-Host "✅ Production environment selected" -ForegroundColor Green
} elseif ($envChoice -eq "2") {
    $targetEnv = "sandbox"
    $baseUrl = "https://sandbox.momodeveloper.mtn.com"
    $currency = "EUR"
    Write-Host "✅ Sandbox environment selected" -ForegroundColor Green
} else {
    Write-Host "❌ Invalid choice. Exiting." -ForegroundColor Red
    exit 1
}

Write-Host ""

# Get credentials
$subscriptionKey = Read-Host "🔑 Enter your MTN MoMo Subscription Key" -AsSecureString
$subscriptionKeyPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($subscriptionKey))

$apiUserId = Read-Host "👤 Enter your API User ID (UUID)"

$apiKey = Read-Host "🔐 Enter your API Key" -AsSecureString
$apiKeyPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($apiKey))

# Validate inputs
if ([string]::IsNullOrWhiteSpace($subscriptionKeyPlain) -or [string]::IsNullOrWhiteSpace($apiUserId) -or [string]::IsNullOrWhiteSpace($apiKeyPlain)) {
    Write-Host "❌ All fields are required. Please try again." -ForegroundColor Red
    exit 1
}

# Validate UUID format for API User ID
$uuidPattern = "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"
if ($apiUserId -notmatch $uuidPattern) {
    Write-Host "⚠️  Warning: API User ID doesn't look like a valid UUID" -ForegroundColor Yellow
    $continueChoice = Read-Host "Continue anyway? (y/N)"
    if ($continueChoice -ne "y" -and $continueChoice -ne "Y") {
        Write-Host "❌ Aborted." -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "🔧 Setting up Supabase secrets..." -ForegroundColor Cyan

# Set the secrets
try {
    supabase secrets set "MTN_MOMO_SUBSCRIPTION_KEY=$subscriptionKeyPlain"
    supabase secrets set "MTN_MOMO_API_USER_ID=$apiUserId"
    supabase secrets set "MTN_MOMO_API_KEY=$apiKeyPlain"
    supabase secrets set "MTN_MOMO_TARGET_ENVIRONMENT=$targetEnv"
    supabase secrets set "MTN_MOMO_BASE_URL=$baseUrl"
    supabase secrets set "MTN_MOMO_CURRENCY=$currency"

    if ($targetEnv -eq "sandbox") {
        supabase secrets set "MTN_MOMO_SANDBOX_AMOUNT_EUR=1"
    }

    Write-Host ""
    Write-Host "✅ Secrets have been set successfully!" -ForegroundColor Green
    Write-Host ""
    Write-Host "📝 Summary:" -ForegroundColor Cyan
    Write-Host "   Environment: $targetEnv" -ForegroundColor White
    Write-Host "   Base URL: $baseUrl" -ForegroundColor White
    Write-Host "   Currency: $currency" -ForegroundColor White
    Write-Host "   API User ID: $apiUserId" -ForegroundColor White
    Write-Host ""
    Write-Host "🧪 Next steps:" -ForegroundColor Cyan
    Write-Host "1. Deploy your edge function: supabase functions deploy subscription-payment" -ForegroundColor White
    Write-Host "2. Test the connection using the debug panel in your billing page" -ForegroundColor White
    Write-Host "3. Try a test payment with a small amount" -ForegroundColor White
    Write-Host ""
    Write-Host "📚 For troubleshooting, see: MTN_MOMO_SETUP_GUIDE.md" -ForegroundColor Yellow

} catch {
    Write-Host "❌ Failed to set secrets: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
} finally {
    # Clear sensitive variables
    $subscriptionKeyPlain = $null
    $apiKeyPlain = $null
}