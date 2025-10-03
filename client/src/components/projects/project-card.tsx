import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Project, Task } from '@/types';
import { FolderOpen, Users, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProjectCardProps {
  project: Project;
  className?: string;
}

const getInitials = (name: string) => {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
};

export const ProjectCard: React.FC<ProjectCardProps> = ({ project, className }) => {
  const tasks = project.tasks || [];
  const completedTasks = tasks.filter(task => task.status === 'done').length;
  const totalTasks = tasks.length;
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const members = project.members || [];
  const totalMembers = members.length + 1; // +1 for owner

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric' 
    });
  };

  return (
    <Card 
      className={cn(
        "hover:shadow-md transition-shadow duration-200 cursor-pointer group",
        className
      )}
      data-testid={`project-card-${project.id}`}
    >
      <CardContent className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
              <FolderOpen className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                {project.name}
              </h3>
              <p className="text-sm text-muted-foreground">
                {totalTasks} tasks • {totalMembers} members
              </p>
            </div>
          </div>
        </div>

        {/* Description */}
        {project.description && (
          <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
            {project.description}
          </p>
        )}

        {/* Progress */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-foreground">Progress</span>
            <span className="text-sm font-medium text-foreground">{progress}%</span>
          </div>
          <Progress 
            value={progress} 
            className="h-2"
            data-testid={`project-progress-${project.id}`}
          />
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>{completedTasks} completed</span>
            <span>{totalTasks - completedTasks} remaining</span>
          </div>
        </div>

        {/* Team Avatars */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="flex -space-x-2" data-testid={`project-avatars-${project.id}`}>
              {/* Owner */}
              {project.owner && (
                <Avatar className="h-6 w-6 border-2 border-card">
                  <AvatarImage src={project.owner.avatar} />
                  <AvatarFallback className="text-xs">
                    {getInitials(project.owner.name)}
                  </AvatarFallback>
                </Avatar>
              )}
              
              {/* Members */}
              {members.slice(0, 3).map((member) => (
                <Avatar key={member.id} className="h-6 w-6 border-2 border-card">
                  <AvatarImage src={member.user.avatar} />
                  <AvatarFallback className="text-xs">
                    {getInitials(member.user.name)}
                  </AvatarFallback>
                </Avatar>
              ))}
              
              {/* More members indicator */}
              {totalMembers > 4 && (
                <Avatar className="h-6 w-6 border-2 border-card bg-muted">
                  <AvatarFallback className="text-xs">
                    +{totalMembers - 4}
                  </AvatarFallback>
                </Avatar>
              )}
            </div>
            
            <Badge variant="outline" className="text-xs">
              <Users className="h-3 w-3 mr-1" />
              {totalMembers}
            </Badge>
          </div>

          {/* Last updated */}
          <div className="flex items-center space-x-1 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span>Updated {formatDate(project.updatedAt)}</span>
          </div>
        </div>

        {/* Status badges */}
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
          <div className="flex space-x-2">
            {progress === 100 && (
              <Badge variant="default" className="text-xs">
                Completed
              </Badge>
            )}
            {progress > 0 && progress < 100 && (
              <Badge variant="secondary" className="text-xs">
                In Progress
              </Badge>
            )}
            {progress === 0 && (
              <Badge variant="outline" className="text-xs">
                Not Started
              </Badge>
            )}
          </div>
          
          <span className="text-xs text-muted-foreground">
            Created {formatDate(project.createdAt)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
};
