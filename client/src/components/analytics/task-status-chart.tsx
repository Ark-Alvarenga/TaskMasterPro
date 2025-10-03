import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import { ProjectAnalytics } from '@/types';

interface TaskStatusChartProps {
  analytics: ProjectAnalytics | undefined;
  isLoading: boolean;
}

const COLORS = {
  todo: 'hsl(var(--muted-foreground))',
  in_progress: 'hsl(var(--chart-3))',
  done: 'hsl(var(--chart-2))',
};

const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress', 
  done: 'Done',
};

export const TaskStatusChart: React.FC<TaskStatusChartProps> = ({ analytics, isLoading }) => {
  const chartData = React.useMemo(() => {
    if (!analytics) return [];
    
    return analytics.tasksByStatus.map(item => ({
      name: STATUS_LABELS[item.status as keyof typeof STATUS_LABELS] || item.status,
      value: item.count,
      status: item.status,
      percentage: analytics.totalTasks > 0 ? Math.round((item.count / analytics.totalTasks) * 100) : 0,
    })).filter(item => item.value > 0);
  }, [analytics]);

  const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    if (percent < 0.05) return null; // Don't show label for slices less than 5%

    return (
      <text 
        x={x} 
        y={y} 
        fill="white" 
        textAnchor={x > cx ? 'start' : 'end'} 
        dominantBaseline="central"
        fontSize={12}
        fontWeight="bold"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-center">
          <Skeleton className="w-48 h-48 rounded-full" />
        </div>
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Skeleton className="w-3 h-3 rounded-full" />
                <Skeleton className="h-4 w-20" />
              </div>
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!analytics || analytics.totalTasks === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <PieChart className="w-8 h-8" />
          </div>
          <p>No tasks to display</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full" data-testid="task-status-chart">
      {/* Pie Chart */}
      <div className="h-64 mb-6">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={renderCustomizedLabel}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={COLORS[entry.status as keyof typeof COLORS] || '#8884d8'} 
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(var(--popover))',
                border: '1px solid hsl(var(--border))',
                borderRadius: 'var(--radius)',
                fontSize: '12px',
              }}
              formatter={(value: number, name: string, props: any) => [
                `${value} tasks (${props.payload.percentage}%)`,
                name
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div className="space-y-3">
        {chartData.map((item, index) => (
          <div key={item.status} className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: COLORS[item.status as keyof typeof COLORS] }}
              ></div>
              <span className="text-sm text-foreground">{item.name}</span>
            </div>
            <div className="text-right">
              <span className="text-sm font-medium text-foreground">{item.value}</span>
              <span className="text-xs text-muted-foreground ml-2">({item.percentage}%)</span>
            </div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="mt-6 pt-4 border-t border-border">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-foreground">Total Tasks</span>
          <span className="text-2xl font-bold text-foreground">{analytics.totalTasks}</span>
        </div>
      </div>
    </div>
  );
};
