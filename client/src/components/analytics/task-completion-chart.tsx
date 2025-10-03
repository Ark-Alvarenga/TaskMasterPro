import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/skeleton';
import { Task } from '@/types';

interface TaskCompletionChartProps {
  projectId: string;
}

// Generate mock data for the last 7 days
const generateChartData = (tasks: Task[]) => {
  const now = new Date();
  const data = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    
    const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
    const dateStr = date.toISOString().split('T')[0];
    
    // Count completed tasks for this day
    const completedTasks = tasks.filter(task => {
      if (task.status !== 'done') return false;
      
      const taskCompletedDate = new Date(task.updatedAt);
      const taskDateStr = taskCompletedDate.toISOString().split('T')[0];
      
      return taskDateStr === dateStr;
    }).length;

    data.push({
      day: dayName,
      completed: completedTasks,
      date: dateStr,
    });
  }

  return data;
};

export const TaskCompletionChart: React.FC<TaskCompletionChartProps> = ({ projectId }) => {
  const { data: tasks = [], isLoading } = useQuery<Task[]>({
    queryKey: ['/api/projects', projectId, 'tasks'],
    enabled: !!projectId,
  });

  const chartData = React.useMemo(() => generateChartData(tasks), [tasks]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="w-full h-64" data-testid="task-completion-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{
            top: 5,
            right: 30,
            left: 20,
            bottom: 5,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
          <XAxis 
            dataKey="day" 
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
          />
          <YAxis 
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'hsl(var(--popover))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 'var(--radius)',
              fontSize: '12px',
            }}
            labelFormatter={(label, payload) => {
              const data = payload?.[0]?.payload;
              return data ? `${label}, ${new Date(data.date).toLocaleDateString()}` : label;
            }}
            formatter={(value: number) => [value, 'Tasks Completed']}
          />
          <Bar 
            dataKey="completed" 
            fill="hsl(var(--primary))"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
