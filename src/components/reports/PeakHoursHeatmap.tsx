import { useMemo } from 'react';
import { Card } from '@/components/ui/card';

interface PeakHoursHeatmapProps {
  hourlyData: Array<{ hour: number; revenue: number; orders: number }>;
  formatPrice: (price: number) => string;
}

export function PeakHoursHeatmap({ hourlyData, formatPrice }: PeakHoursHeatmapProps) {
  const { maxOrders, maxRevenue, heatmapData } = useMemo(() => {
    const maxOrders = Math.max(...hourlyData.map(h => h.orders), 1);
    const maxRevenue = Math.max(...hourlyData.map(h => h.revenue), 1);
    
    const heatmapData = hourlyData.map(hour => ({
      ...hour,
      orderIntensity: (hour.orders / maxOrders) * 100,
      revenueIntensity: (hour.revenue / maxRevenue) * 100,
      displayHour: hour.hour === 0 ? '12 AM' : 
                   hour.hour < 12 ? `${hour.hour} AM` :
                   hour.hour === 12 ? '12 PM' : 
                   `${hour.hour - 12} PM`
    }));
    
    return { maxOrders, maxRevenue, heatmapData };
  }, [hourlyData]);

  const getIntensityColor = (intensity: number) => {
    if (intensity === 0) return 'bg-gray-100 dark:bg-gray-800';
    if (intensity < 25) return 'bg-blue-200 dark:bg-blue-900';
    if (intensity < 50) return 'bg-blue-400 dark:bg-blue-700';
    if (intensity < 75) return 'bg-blue-600 dark:bg-blue-500';
    return 'bg-blue-800 dark:bg-blue-400';
  };

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold text-foreground">Peak Hours Heatmap</h3>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Low</span>
          <div className="flex gap-1">
            <div className="w-3 h-3 rounded bg-gray-100 dark:bg-gray-800"></div>
            <div className="w-3 h-3 rounded bg-blue-200 dark:bg-blue-900"></div>
            <div className="w-3 h-3 rounded bg-blue-400 dark:bg-blue-700"></div>
            <div className="w-3 h-3 rounded bg-blue-600 dark:bg-blue-500"></div>
            <div className="w-3 h-3 rounded bg-blue-800 dark:bg-blue-400"></div>
          </div>
          <span>High</span>
        </div>
      </div>
      
      <div className="space-y-3">
        {/* Orders Heatmap */}
        <div>
          <h4 className="text-sm font-medium text-foreground mb-2">Order Volume</h4>
          <div className="grid grid-cols-12 gap-1">
            {heatmapData.map((hour) => (
              <div
                key={`orders-${hour.hour}`}
                className={`aspect-square rounded text-xs flex items-center justify-center text-white font-medium cursor-pointer transition-all hover:scale-110 ${getIntensityColor(hour.orderIntensity)}`}
                title={`${hour.displayHour}: ${hour.orders} orders`}
              >
                {hour.hour}
              </div>
            ))}
          </div>
        </div>
        
        {/* Revenue Heatmap */}
        <div>
          <h4 className="text-sm font-medium text-foreground mb-2">Revenue</h4>
          <div className="grid grid-cols-12 gap-1">
            {heatmapData.map((hour) => (
              <div
                key={`revenue-${hour.hour}`}
                className={`aspect-square rounded text-xs flex items-center justify-center text-white font-medium cursor-pointer transition-all hover:scale-110 ${getIntensityColor(hour.revenueIntensity)}`}
                title={`${hour.displayHour}: ${formatPrice(hour.revenue)}`}
              >
                {hour.hour}
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {/* Peak Hours Summary */}
      <div className="mt-4 pt-4 border-t border-border">
        <h4 className="text-sm font-medium text-foreground mb-2">Top Peak Hours</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {heatmapData
            .filter(h => h.orders > 0)
            .sort((a, b) => b.orders - a.orders)
            .slice(0, 3)
            .map((hour, index) => (
              <div key={hour.hour} className="text-center p-2 rounded-lg bg-muted/50">
                <div className="text-xs text-muted-foreground">#{index + 1} Peak</div>
                <div className="font-semibold text-sm">{hour.displayHour}</div>
                <div className="text-xs text-muted-foreground">
                  {hour.orders} orders • {formatPrice(hour.revenue)}
                </div>
              </div>
            ))}
        </div>
      </div>
    </Card>
  );
}