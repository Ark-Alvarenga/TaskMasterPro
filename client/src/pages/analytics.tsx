import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { TaskCompletionChart } from '@/components/analytics/task-completion-chart';
import { TaskStatusChart } from '@/components/analytics/task-status-chart';
import { TeamPerformance } from '@/components/analytics/team-performance';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useWebSocket } from '@/hooks/use-websocket';
import { Project, ProjectAnalytics } from '@/types';
import { 
  CheckSquare, 
  Clock, 
  TrendingUp,
  AlertCircle,
  BarChart3,
  PieChart
} from 'lucide-react';

export default function Analytics() {
  const [selectedProjectId, setSelectedProjectId] = React.useState<string>('');
  const { isConnected } = useWebSocket();

  // Fetch projects
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
  });

  // Set default project
  React.useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  // Fetch analytics for selected project
  const { data: analytics, isLoading: analyticsLoading } = useQuery<ProjectAnalytics>({
    queryKey: ['/api/projects', selectedProjectId, 'analytics'],
    enabled: !!selectedProjectId,
  });

  const selectedProject = projects.find(p => p.id === selectedProjectId);
  const completionRate = analytics 
    ? Math.round((analytics.completedTasks / Math.max(analytics.totalTasks, 1)) * 100)
    : 0;

  return (
    <div className="flex h-screen overflow-hidden bg-background" data-testid="analytics-page">
      <Sidebar onlineUsers={isConnected ? 1 : 0} />
      
      <main className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Analytics & Insights"
          showNewTaskButton={false}
          onlineUsers={isConnected ? 1 : 0}
        />
        
        <div className="flex-1 overflow-auto p-6">
          {/* Project Selector */}
          <div className="mb-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-2">Analytics Dashboard</h2>
                <p className="text-muted-foreground">Track your team's productivity and project progress</p>
              </div>
              
              <div className="w-64">
                <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                  <SelectTrigger data-testid="select-project">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {!selectedProject ? (
            <div className="text-center py-12">
              <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Select a project to view analytics</p>
            </div>
          ) : (
            <>
              {/* Key Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                <Card data-testid="metric-total-tasks">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                        <CheckSquare className="h-6 w-6 text-primary" />
                      </div>
                      <Badge variant="secondary">
                        <TrendingUp className="h-3 w-3 mr-1" />
                        Total
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      {analyticsLoading ? (
                        <Skeleton className="h-8 w-16" />
                      ) : (
                        <h3 className="text-3xl font-bold text-foreground">
                          {analytics?.totalTasks || 0}
                        </h3>
                      )}
                      <p className="text-sm text-muted-foreground">Total Tasks</p>
                    </div>
                  </CardContent>
                </Card>

                <Card data-testid="metric-completed-tasks">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-12 h-12 bg-green-500/10 rounded-lg flex items-center justify-center">
                        <CheckSquare className="h-6 w-6 text-green-500" />
                      </div>
                      <Badge variant="secondary">
                        <TrendingUp className="h-3 w-3 mr-1" />
                        {completionRate}%
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      {analyticsLoading ? (
                        <Skeleton className="h-8 w-16" />
                      ) : (
                        <h3 className="text-3xl font-bold text-foreground">
                          {analytics?.completedTasks || 0}
                        </h3>
                      )}
                      <p className="text-sm text-muted-foreground">Completed Tasks</p>
                    </div>
                  </CardContent>
                </Card>

                <Card data-testid="metric-completion-rate">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-12 h-12 bg-blue-500/10 rounded-lg flex items-center justify-center">
                        <TrendingUp className="h-6 w-6 text-blue-500" />
                      </div>
                      <Badge variant={completionRate >= 80 ? "default" : completionRate >= 50 ? "secondary" : "outline"}>
                        {completionRate >= 80 ? "Excellent" : completionRate >= 50 ? "Good" : "Needs Focus"}
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      {analyticsLoading ? (
                        <Skeleton className="h-8 w-16" />
                      ) : (
                        <h3 className="text-3xl font-bold text-foreground">
                          {completionRate}%
                        </h3>
                      )}
                      <p className="text-sm text-muted-foreground">Completion Rate</p>
                    </div>
                  </CardContent>
                </Card>

                <Card data-testid="metric-team-members">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-12 h-12 bg-purple-500/10 rounded-lg flex items-center justify-center">
                        <AlertCircle className="h-6 w-6 text-purple-500" />
                      </div>
                      <Badge variant="outline">
                        {isConnected ? "Online" : "Offline"}
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-3xl font-bold text-foreground">
                        {(selectedProject.members?.length || 0) + 1}
                      </h3>
                      <p className="text-sm text-muted-foreground">Team Members</p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                {/* Task Completion Trend */}
                <Card data-testid="chart-completion-trend">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Task Completion Trend</CardTitle>
                        <p className="text-sm text-muted-foreground">Daily progress over time</p>
                      </div>
                      <BarChart3 className="h-5 w-5 text-muted-foreground" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <TaskCompletionChart projectId={selectedProjectId} />
                  </CardContent>
                </Card>

                {/* Task Status Distribution */}
                <Card data-testid="chart-status-distribution">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>Task Status Distribution</CardTitle>
                        <p className="text-sm text-muted-foreground">Current task breakdown</p>
                      </div>
                      <PieChart className="h-5 w-5 text-muted-foreground" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <TaskStatusChart analytics={analytics} isLoading={analyticsLoading} />
                  </CardContent>
                </Card>
              </div>

              {/* Team Performance and Priority Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Team Performance */}
                <div className="lg:col-span-2">
                  <Card data-testid="team-performance">
                    <CardHeader>
                      <CardTitle>Team Performance</CardTitle>
                      <p className="text-sm text-muted-foreground">Individual contributions and activity</p>
                    </CardHeader>
                    <CardContent>
                      <TeamPerformance 
                        project={selectedProject}
                        analytics={analytics}
                        isLoading={analyticsLoading}
                      />
                    </CardContent>
                  </Card>
                </div>

                {/* Priority Breakdown */}
                <Card data-testid="priority-breakdown">
                  <CardHeader>
                    <CardTitle>Priority Breakdown</CardTitle>
                    <p className="text-sm text-muted-foreground">Tasks by priority level</p>
                  </CardHeader>
                  <CardContent>
                    {analyticsLoading ? (
                      <div className="space-y-4">
                        {[...Array(3)].map((_, i) => (
                          <div key={i} className="space-y-2">
                            <div className="flex justify-between">
                              <Skeleton className="h-4 w-20" />
                              <Skeleton className="h-4 w-8" />
                            </div>
                            <Skeleton className="h-2 w-full" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {analytics?.tasksByPriority.map((priority) => {
                          const total = analytics.totalTasks;
                          const percentage = total > 0 ? Math.round((priority.count / total) * 100) : 0;
                          
                          return (
                            <div key={priority.priority}>
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center space-x-2">
                                  <div className={`w-3 h-3 rounded-full ${
                                    priority.priority === 'high' ? 'bg-red-500' :
                                    priority.priority === 'medium' ? 'bg-yellow-500' : 'bg-green-500'
                                  }`}></div>
                                  <span className="text-sm font-medium text-foreground capitalize">
                                    {priority.priority} Priority
                                  </span>
                                </div>
                                <span className="text-sm font-bold text-foreground">
                                  {priority.count}
                                </span>
                              </div>
                              <div className="w-full h-2 bg-muted rounded-full">
                                <div 
                                  className={`h-full rounded-full ${
                                    priority.priority === 'high' ? 'bg-red-500' :
                                    priority.priority === 'medium' ? 'bg-yellow-500' : 'bg-green-500'
                                  }`}
                                  style={{ width: `${percentage}%` }}
                                ></div>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">
                                {percentage}% of total tasks
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
