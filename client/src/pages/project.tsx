import React, { useState } from 'react';
import { useParams } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { KanbanBoard } from '@/components/kanban/kanban-board';
import { ChatPanel } from '@/components/chat/chat-panel';
import { TaskForm } from '@/components/tasks/task-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useWebSocket } from '@/hooks/use-websocket';
import { Project as ProjectType, Task } from '@/types';
import { 
  FolderOpen, 
  Users, 
  MessageCircle,
  Plus,
  UserPlus,
  Settings,
  Calendar,
  Kanban
} from 'lucide-react';

export default function Project() {
  const { projectId } = useParams() as { projectId: string };
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showChatPanel, setShowChatPanel] = useState(false);
  const { isConnected } = useWebSocket(projectId);

  // Fetch project data
  const { data: project, isLoading: projectLoading } = useQuery<ProjectType>({
    queryKey: ['/api/projects', projectId],
    enabled: !!projectId,
  });

  // Fetch tasks
  const { data: tasks = [], isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: ['/api/projects', projectId, 'tasks'],
    enabled: !!projectId,
  });

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const calculateProgress = (tasks: Task[]) => {
    if (tasks.length === 0) return 0;
    const completedTasks = tasks.filter(task => task.status === 'done').length;
    return Math.round((completedTasks / tasks.length) * 100);
  };

  if (projectLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <main className="flex-1 flex flex-col overflow-hidden">
          <div className="border-b border-border px-6 py-4">
            <Skeleton className="h-8 w-64" />
          </div>
          <div className="flex-1 p-6">
            <Skeleton className="h-32 w-full" />
          </div>
        </main>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-foreground mb-2">Project Not Found</h2>
            <p className="text-muted-foreground">The project you're looking for doesn't exist or you don't have access to it.</p>
          </div>
        </main>
      </div>
    );
  }

  const progress = calculateProgress(tasks);

  return (
    <div className="flex h-screen overflow-hidden bg-background" data-testid="project-page">
      <Sidebar onlineUsers={isConnected ? 1 : 0} />
      
      <main className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title={project.name}
          onNewTask={() => setShowTaskForm(true)}
          onlineUsers={isConnected ? 1 : 0}
        />
        
        <div className="flex-1 overflow-hidden">
          <div className="h-full flex">
            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Project Header */}
              <div className="bg-card border-b border-border p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center">
                      <FolderOpen className="h-6 w-6 text-primary-foreground" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-foreground" data-testid="project-name">
                        {project.name}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {tasks.length} tasks • Last updated recently
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    {/* Team Avatars */}
                    <div className="flex -space-x-2" data-testid="team-avatars">
                      {project.owner && (
                        <Avatar className="h-8 w-8 border-2 border-card">
                          <AvatarImage src={project.owner.avatar} />
                          <AvatarFallback className="text-xs">
                            {getInitials(project.owner.name)}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      {project.members?.slice(0, 3).map((member) => (
                        <Avatar key={member.id} className="h-8 w-8 border-2 border-card">
                          <AvatarImage src={member.user.avatar} />
                          <AvatarFallback className="text-xs">
                            {getInitials(member.user.name)}
                          </AvatarFallback>
                        </Avatar>
                      ))}
                      {project.members && project.members.length > 3 && (
                        <Avatar className="h-8 w-8 border-2 border-card bg-muted">
                          <AvatarFallback className="text-xs">
                            +{project.members.length - 3}
                          </AvatarFallback>
                        </Avatar>
                      )}
                    </div>

                    <Button variant="outline" size="sm" data-testid="button-invite-member">
                      <UserPlus className="h-4 w-4 mr-2" />
                      Invite
                    </Button>

                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => setShowChatPanel(!showChatPanel)}
                      data-testid="button-toggle-chat"
                    >
                      <MessageCircle className="h-4 w-4 mr-2" />
                      Chat
                    </Button>

                    <Button variant="ghost" size="sm" data-testid="button-project-settings">
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-foreground">Overall Progress</span>
                    <span className="text-sm font-medium text-foreground" data-testid="progress-percentage">
                      {progress}%
                    </span>
                  </div>
                  <Progress value={progress} className="h-2" data-testid="progress-bar" />
                </div>
              </div>

              {/* Kanban Board */}
              <div className="flex-1 overflow-hidden">
                <Tabs defaultValue="board" className="h-full flex flex-col">
                  <div className="border-b border-border px-6 py-2">
                    <TabsList>
                      <TabsTrigger value="board" data-testid="tab-board">
                        <Kanban className="h-4 w-4 mr-2" />
                        Board
                      </TabsTrigger>
                      <TabsTrigger value="calendar" data-testid="tab-calendar">
                        <Calendar className="h-4 w-4 mr-2" />
                        Calendar
                      </TabsTrigger>
                    </TabsList>
                  </div>
                  
                  <TabsContent value="board" className="flex-1 mt-0">
                    <KanbanBoard 
                      projectId={projectId} 
                      tasks={tasks}
                      isLoading={tasksLoading}
                    />
                  </TabsContent>
                  
                  <TabsContent value="calendar" className="flex-1 mt-0 p-6">
                    <div className="text-center py-12">
                      <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">Calendar view coming soon</p>
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            </div>

            {/* Chat Panel */}
            {showChatPanel && (
              <div className="w-80 border-l border-border flex-shrink-0">
                <ChatPanel 
                  projectId={projectId}
                  onClose={() => setShowChatPanel(false)}
                />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Task Creation Modal */}
      {showTaskForm && (
        <TaskForm
          projectId={projectId}
          onClose={() => setShowTaskForm(false)}
          onSuccess={() => setShowTaskForm(false)}
        />
      )}
    </div>
  );
}
