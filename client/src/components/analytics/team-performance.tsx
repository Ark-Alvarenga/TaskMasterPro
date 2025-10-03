import React from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Project, ProjectAnalytics } from '@/types';
import { Crown, Shield, Eye } from 'lucide-react';

interface TeamPerformanceProps {
  project: Project | undefined;
  analytics: ProjectAnalytics | undefined;
  isLoading: boolean;
}

const getInitials = (name: string) => {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
};

const getRoleIcon = (role: string) => {
  switch (role) {
    case 'admin':
      return <Crown className="h-3 w-3 text-yellow-500" />;
    case 'member':
      return <Shield className="h-3 w-3 text-blue-500" />;
    case 'viewer':
      return <Eye className="h-3 w-3 text-green-500" />;
    default:
      return <Shield className="h-3 w-3 text-gray-500" />;
  }
};

// Mock performance data - in a real app, this would come from the backend
const generatePerformanceData = (project: Project, analytics: ProjectAnalytics) => {
  const allMembers = [
    // Owner as admin
    {
      user: project.owner!,
      role: 'admin' as const,
      tasksCompleted: Math.floor(Math.random() * 15) + 5,
      totalTasks: Math.floor(Math.random() * 20) + 10,
    },
    // Members
    ...(project.members || []).map(member => ({
      user: member.user,
      role: member.role,
      tasksCompleted: Math.floor(Math.random() * 12) + 2,
      totalTasks: Math.floor(Math.random() * 16) + 5,
    })),
  ];

  // Sort by completion rate
  return allMembers.sort((a, b) => {
    const rateA = a.totalTasks > 0 ? a.tasksCompleted / a.totalTasks : 0;
    const rateB = b.totalTasks > 0 ? b.tasksCompleted / b.totalTasks : 0;
    return rateB - rateA;
  });
};

export const TeamPerformance: React.FC<TeamPerformanceProps> = ({ 
  project, 
  analytics, 
  isLoading 
}) => {
  const performanceData = React.useMemo(() => {
    if (!project || !analytics) return [];
    return generatePerformanceData(project, analytics);
  }, [project, analytics]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="flex items-center space-x-4">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-16" />
              </div>
              <Skeleton className="h-2 w-full" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!project || !analytics || performanceData.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>No team performance data available</p>
      </div>
    );
  }

  const maxTasks = Math.max(...performanceData.map(member => member.tasksCompleted));

  return (
    <div className="space-y-4" data-testid="team-performance">
      {performanceData.map((member, index) => {
        const completionRate = member.totalTasks > 0 
          ? Math.round((member.tasksCompleted / member.totalTasks) * 100)
          : 0;
        
        const relativePerformance = maxTasks > 0 
          ? Math.round((member.tasksCompleted / maxTasks) * 100)
          : 0;

        return (
          <div 
            key={member.user.id} 
            className="flex items-center space-x-4 p-3 rounded-lg hover:bg-muted/50 transition-colors"
            data-testid={`team-member-${member.user.id}`}
          >
            {/* Avatar and Rank */}
            <div className="flex items-center space-x-3">
              <div className="relative">
                {index === 0 && (
                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-yellow-500 rounded-full flex items-center justify-center">
                    <span className="text-xs text-white font-bold">1</span>
                  </div>
                )}
                <Avatar className="h-10 w-10">
                  <AvatarImage src={member.user.avatar} />
                  <AvatarFallback>
                    {getInitials(member.user.name)}
                  </AvatarFallback>
                </Avatar>
              </div>
            </div>

            {/* Member Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center space-x-2">
                  <span className="font-medium text-foreground">
                    {member.user.name}
                  </span>
                  <Badge variant="outline" className="text-xs flex items-center space-x-1">
                    {getRoleIcon(member.role)}
                    <span className="capitalize">{member.role}</span>
                  </Badge>
                </div>
                <div className="text-right">
                  <span className="text-sm font-medium text-foreground">
                    {member.tasksCompleted} tasks
                  </span>
                  <div className="text-xs text-muted-foreground">
                    {completionRate}% completion
                  </div>
                </div>
              </div>
              
              {/* Performance Bar */}
              <div className="space-y-1">
                <Progress 
                  value={relativePerformance} 
                  className="h-2"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{member.tasksCompleted} completed</span>
                  <span>{member.totalTasks - member.tasksCompleted} pending</span>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Team Summary */}
      <div className="mt-6 pt-4 border-t border-border">
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-foreground">
              {performanceData.length}
            </div>
            <div className="text-xs text-muted-foreground">Team Members</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground">
              {performanceData.reduce((sum, member) => sum + member.tasksCompleted, 0)}
            </div>
            <div className="text-xs text-muted-foreground">Total Completed</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground">
              {performanceData.reduce((sum, member) => sum + member.totalTasks, 0)}
            </div>
            <div className="text-xs text-muted-foreground">Total Tasks</div>
          </div>
        </div>
      </div>
    </div>
  );
};
