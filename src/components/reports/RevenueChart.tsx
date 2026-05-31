import { useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface RevenueChartProps {
  dailyTrends: Array<{ date: string; revenue: number; orders: number; covers: number }>;
  formatPrice: (price: number) => string;
}

export function RevenueChart({ dailyTrends, formatPrice }: RevenueChartProps) {
  const { maxRevenue, trend, chartData, change } = useMemo(() => {
    const maxRevenue = Math.max(...dailyTrends.map(d => d.revenue), 1);
    
    // Calculate trend (comparing last 3 days vs previous 3 days)
    const recent = dailyTrends.slice(-3);
    const previous = dailyTrends.slice(-6, -3);
    
    const recentAvg = recent.reduce((sum, d) => sum + d.revenue, 0) / recent.length;
    const previousAvg = previous.reduce((sum, d) => sum + d.revenue, 0) / previous.length;
    
    let trend: 'up' | 'down' | 'flat' = 'flat';
    const change = ((recentAvg - previousAvg) / (previousAvg || 1)) * 100;
    
    if (Math.abs(change) > 5) {
      trend = change > 0 ? 'up' : 'down';
    }
    
    const chartData = dailyTrends.map(day => ({
      ...day,
      height: (day.revenue / maxRevenue) * 100,
      dayName: new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' }),
      dayNumber: new Date(day.date).getDate()
    }));
    
    return { maxRevenue, trend, chartData, change: Math.abs(change) };
  }, [dailyTrends]);

  const getTrendIcon = () => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'down': return <TrendingDown className="h-4 w-4 text-red-500" />;
      default: return <Minus className="h-4 w-4 text-gray-500" />;
    }
  };

  const getTrendColor = () => {
    switch (trend) {
      case 'up': return 'text-green-600 dark:text-green-400';
      case 'down': return 'text-red-600 dark:text-red-400';
      default: return 'text-gray-600 dark:text-gray-400';
    }
  };

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-base font-semibold text-foreground">7-Day Revenue Trend</h3>
        <div className={`flex items-center gap-1 text-sm font-medium ${getTrendColor()}`}>
          {getTrendIcon()}
          <span>
            {trend === 'flat' ? 'Stable' : `${Math.round(change)}% ${trend === 'up' ? 'up' : 'down'}`}
          </span>
        </div>
      </div>
      
      {/* Chart */}
      <div className="relative h-48 sm:h-56 mb-6">
        {/* Chart container with proper left padding for Y-axis labels */}
        <div className="ml-14 sm:ml-18 relative h-full">
          {/* Grid lines for better readability */}
          <div className="absolute inset-0">
            {[0, 25, 50, 75, 100].map((percent) => (
              <div
                key={percent}
                className="absolute w-full border-t border-border/30"
                style={{ bottom: `${percent}%` }}
              />
            ))}
          </div>
          
          {/* Chart bars */}
          <div className="absolute inset-0 flex items-end justify-between gap-1 sm:gap-2 px-2">
            {chartData.map((day) => (
              <div key={day.date} className="flex-1 flex flex-col items-center group">
                <div
                  className="w-full bg-gradient-to-t from-primary to-primary/60 rounded-t-sm transition-all duration-300 hover:from-primary/90 hover:to-primary/70 cursor-pointer shadow-sm hover:shadow-md relative"
                  style={{ 
                    height: `${Math.max(day.height, 3)}%`,
                    minHeight: day.revenue > 0 ? '8px' : '2px'
                  }}
                  title={`${day.dayName} ${day.dayNumber}: ${formatPrice(day.revenue)} (${day.orders} orders)`}
                >
                  {/* Hover tooltip */}
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap z-10">
                    {formatPrice(day.revenue)}
                    <div className="text-[10px] text-gray-300">{day.orders} orders</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        
        {/* Y-axis labels - positioned with proper spacing from left edge */}
        <div className="absolute left-2 top-0 h-full flex flex-col justify-between text-xs text-muted-foreground w-12 sm:w-16">
          <span className="text-right">{formatPrice(maxRevenue)}</span>
          <span className="text-right">{formatPrice(maxRevenue * 0.75)}</span>
          <span className="text-right">{formatPrice(maxRevenue * 0.5)}</span>
          <span className="text-right">{formatPrice(maxRevenue * 0.25)}</span>
          <span className="text-right">0</span>
        </div>
      </div>
      
      {/* X-axis labels */}
      <div className="ml-14 sm:ml-18 flex justify-between text-xs text-muted-foreground mb-4 px-2">
        {chartData.map((day) => (
          <div key={day.date} className="flex-1 text-center">
            <div className="font-medium">{day.dayName}</div>
            <div className="text-[10px] text-muted-foreground/70">{day.dayNumber}</div>
          </div>
        ))}
      </div>
      
      {/* Summary Stats */}
      <div className="pt-4 border-t border-border">
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center p-3 rounded-lg bg-muted/30">
            <div className="text-xs text-muted-foreground mb-1">Total Revenue</div>
            <div className="font-semibold text-sm text-foreground">
              {formatPrice(dailyTrends.reduce((sum, d) => sum + d.revenue, 0))}
            </div>
          </div>
          <div className="text-center p-3 rounded-lg bg-muted/30">
            <div className="text-xs text-muted-foreground mb-1">Total Orders</div>
            <div className="font-semibold text-sm text-foreground">
              {dailyTrends.reduce((sum, d) => sum + d.orders, 0)}
            </div>
          </div>
          <div className="text-center p-3 rounded-lg bg-muted/30">
            <div className="text-xs text-muted-foreground mb-1">Total Covers</div>
            <div className="font-semibold text-sm text-foreground">
              {dailyTrends.reduce((sum, d) => sum + d.covers, 0)}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}