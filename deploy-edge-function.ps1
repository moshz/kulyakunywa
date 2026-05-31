# Deploy subscription payment edge function to Supabase
Write-Host "Deploying subscription-payment edge function..." -ForegroundColor Blue

# Check if supabase CLI is installed
if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) {
    Write-Host "Error: Supabase CLI is not installed. Please install it first." -ForegroundColor Red
    Write-Host "Visit: https://supabase.com/docs/guides/cli" -ForegroundColor Yellow
    exit 1
}

# Deploy the function
Write-Host "Running: supabase functions deploy subscription-payment --project-ref hoaqfdqjjwmqvazwoivj" -ForegroundColor Gray
supabase functions deploy subscription-payment --project-ref hoaqfdqjjwmqvazwoivj

if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Edge function deployed successfully!" -ForegroundColor Green
    Write-Host "🔗 Function URL: https://hoaqfdqjjwmqvazwoivj.supabase.co/functions/v1/subscription-payment" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Test the function with:" -ForegroundColor Yellow
    Write-Host "curl -X GET https://hoaqfdqjjwmqvazwoivj.supabase.co/functions/v1/subscription-payment/health" -ForegroundColor Gray
} else {
    Write-Host "❌ Deployment failed!" -ForegroundColor Red
    exit 1
}