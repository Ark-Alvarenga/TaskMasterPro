import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { ProjectCard } from '@/components/projects/project-card';
import { TaskForm } from '@/components/tasks/task-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/use-auth';
import { useWebSocket } from '@/hooks/use-websocket';
import { Project, UserStats, ActivityLog } from '@/types';
import { 
  CheckSquare, 
  Clock, 
  FolderOpen, 
  Users, 
  TrendingUp,
  Plus,
  AlertCircle
} from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const [showTaskForm, setShowTaskForm] = useState(false);
  const { isConnected } = useWebSocket();

  // Fetch projects
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
  });

  // Fetch user stats
  const { data: userStats, isLoading: statsLoading } = useQuery<UserStats>({
    queryKey: ['/api/users/me/stats'],
  });

  // Fetch recent activity (using first project for demo)
  const { data: recentActivity = [] } = useQuery<ActivityLog[]>({
    queryKey: ['/api/projects', projects[0]?.id, 'activity'],
    enabled: !!projects[0]?.id,
  });

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'just now';
    if (diffInMinutes < 60) return `${diffInMinutes} minutes ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)} hours ago`;
    return `${Math.floor(diffInMinutes / 1440)} days ago`;
  };

  const getActivityIcon = (action: string) => {
    switch (action) {
      case 'created_task':
        return <CheckSquare className="h-4 w-4 text-primary" />;
      case 'completed_task':
        return <CheckSquare className="h-4 w-4 text-green-500" />;
      case 'created_project':
        return <FolderOpen className="h-4 w-4 text-blue-500" />;
      case 'added_member':
        return <Users className="h-4 w-4 text-purple-500" />;
      default:
        return <AlertCircle className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getActivityMessage = (activity: ActivityLog) => {
    const userName = activity.user.name;
    switch (activity.action) {
      case 'created_task':
        return `${userName} created task "${activity.metadata?.title}"`;
      case 'completed_task':
        return `${userName} completed task "${activity.metadata?.title}"`;
      case 'created_project':
        return `${userName} created project "${activity.metadata?.name}"`;
      case 'added_member':
        return `${userName} added ${activity.metadata?.memberEmail} to the team`;
      default:
        return `${userName} performed an action`;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background" data-testid="dashboard-page">
      <Sidebar onlineUsers={isConnected ? 1 : 0} />
      
      <main className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Dashboard" 
          onNewTask={() => setShowTaskForm(true)}
          onlineUsers={isConnected ? 1 : 0}
        />
        
        <div className="flex-1 overflow-auto p-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
            <Card data-testid="stat-active-tasks">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                    <CheckSquare className="h-6 w-6 text-primary" />
                  </div>
                  {userStats && (
                    <Badge variant="secondary">
                      <TrendingUp className="h-3 w-3 mr-1" />
                      Active
                    </Badge>
                  )}
                </div>
                <div className="space-y-1">
                  {statsLoading ? (
                    <Skeleton className="h-8 w-16" />
                  ) : (
                    <h3 className="text-2xl font-bold text-foreground">
                      {userStats?.totalTasks || 0}
                    </h3>
                  )}
                  <p className="text-sm text-muted-foreground">Active Tasks</p>
                </div>
              </CardContent>
            </Card>

            <Card data-testid="stat-completed-tasks">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-green-500/10 rounded-lg flex items-center justify-center">
                    <CheckSquare className="h-6 w-6 text-green-500" />
                  </div>
                  {userStats && (
                    <Badge variant="secondary">
                      <TrendingUp className="h-3 w-3 mr-1" />
                      {userStats.totalTasks > 0 
                        ? Math.round((userStats.completedTasks / userStats.totalTasks) * 100)
                        : 0}%
                    </Badge>
                  )}
                </div>
                <div className="space-y-1">
                  {statsLoading ? (
                    <Skeleton className="h-8 w-16" />
                  ) : (
                    <h3 className="text-2xl font-bold text-foreground">
                      {userStats?.completedTasks || 0}
                    </h3>
                  )}
                  <p className="text-sm text-muted-foreground">Completed</p>
                </div>
              </CardContent>
            </Card>

            <Card data-testid="stat-projects">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-blue-500/10 rounded-lg flex items-center justify-center">
                    <FolderOpen className="h-6 w-6 text-blue-500" />
                  </div>
                  <Badge variant="outline">{projects.length} Active</Badge>
                </div>
                <div className="space-y-1">
                  {projectsLoading ? (
                    <Skeleton className="h-8 w-16" />
                  ) : (
                    <h3 className="text-2xl font-bold text-foreground">
                      {projects.length}
                    </h3>
                  )}
                  <p className="text-sm text-muted-foreground">Projects</p>
                </div>
              </CardContent>
            </Card>

            <Card data-testid="stat-overdue-tasks">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-red-500/10 rounded-lg flex items-center justify-center">
                    <Clock className="h-6 w-6 text-red-500" />
                  </div>
                  {userStats?.overdueTasks && userStats.overdueTasks > 0 && (
                    <Badge variant="destructive">Urgent</Badge>
                  )}
                </div>
                <div className="space-y-1">
                  {statsLoading ? (
                    <Skeleton className="h-8 w-16" />
                  ) : (
                    <h3 className="text-2xl font-bold text-foreground">
                      {userStats?.overdueTasks || 0}
                    </h3>
                  )}
                  <p className="text-sm text-muted-foreground">Overdue</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Projects and Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Projects */}
            <div className="lg:col-span-2">
              <Card data-testid="projects-section">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Recent Projects</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Manage your active projects
                    </p>
                  </div>
                  <Button variant="outline" size="sm" data-testid="button-view-all-projects">
                    View All
                  </Button>
                </CardHeader>
                <CardContent>
                  {projectsLoading ? (
                    <div className="space-y-4">
                      {[...Array(3)].map((_, i) => (
                        <div key={i} className="flex items-center space-x-4">
                          <Skeleton className="h-12 w-12 rounded-lg" />
                          <div className="space-y-2">
                            <Skeleton className="h-4 w-48" />
                            <Skeleton className="h-3 w-32" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : projects.length === 0 ? (
                    <div className="text-center py-8">
                      <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground mb-4">No projects yet</p>
                      <Button data-testid="button-create-first-project">
                        <Plus className="h-4 w-4 mr-2" />
                        Create Your First Project
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {projects.slice(0, 3).map((project) => (
                        <Link key={project.id} href={`/project/${project.id}`}>
                          <ProjectCard project={project} />
                        </Link>
                      ))}
                      
                      <Button
                        variant="outline"
                        className="w-full border-dashed"
                        data-testid="button-create-project"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Create New Project
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <div>
              <Card data-testid="activity-section">
                <CardHeader>
                  <CardTitle>Recent Activity</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Latest updates from your team
                  </p>
                </CardHeader>
                <CardContent>
                  {recentActivity.length === 0 ? (
                    <div className="text-center py-8">
                      <AlertCircle className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">No recent activity</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {recentActivity.slice(0, 5).map((activity) => (
                        <div key={activity.id} className="flex space-x-3" data-testid={`activity-${activity.id}`}>
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={activity.user.avatar} />
                            <AvatarFallback className="text-xs">
                              {getInitials(activity.user.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center space-x-2">
                              {getActivityIcon(activity.action)}
                              <p className="text-sm text-foreground">
                                {getActivityMessage(activity)}
                              </p>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {formatTimeAgo(activity.createdAt)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

      {/* Task Creation Modal */}
      {showTaskForm && (
        <TaskForm
          projectId={projects[0]?.id}
          onClose={() => setShowTaskForm(false)}
          onSuccess={() => setShowTaskForm(false)}
        />
      )}
    </div>
  );
}
