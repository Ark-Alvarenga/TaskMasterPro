import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { TaskForm } from '../tasks/task-form';
import { Task } from '@/types';
import { 
  Calendar, 
  MessageCircle, 
  Paperclip, 
  CheckSquare,
  MoreHorizontal,
  Clock
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface TaskCardProps {
  task: Task;
  projectId: string;
  isDragging?: boolean;
}

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'high':
      return 'border-l-red-500 bg-red-50 dark:bg-red-900/20';
    case 'medium':
      return 'border-l-yellow-500 bg-yellow-50 dark:bg-yellow-900/20';
    case 'low':
      return 'border-l-green-500 bg-green-50 dark:bg-green-900/20';
    default:
      return 'border-l-gray-500 bg-gray-50 dark:bg-gray-900/20';
  }
};

const getPriorityBadge = (priority: string) => {
  switch (priority) {
    case 'high':
      return <Badge variant="destructive">High Priority</Badge>;
    case 'medium':
      return <Badge variant="secondary">Medium</Badge>;
    case 'low':
      return <Badge variant="outline">Low</Badge>;
    default:
      return <Badge variant="outline">{priority}</Badge>;
  }
};

const getInitials = (name: string) => {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const isOverdue = date < now;
  
  return {
    formatted: date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric' 
    }),
    isOverdue,
  };
};

export const TaskCard: React.FC<TaskCardProps> = ({ 
  task, 
  projectId, 
  isDragging = false 
}) => {
  const [showEditForm, setShowEditForm] = useState(false);
  
  const dueDate = task.dueDate ? formatDate(task.dueDate) : null;
  const completedSubtasks = 0; // This would come from subtasks if implemented
  const totalSubtasks = 0; // This would come from subtasks if implemented
  const progress = totalSubtasks > 0 ? (completedSubtasks / totalSubtasks) * 100 : 0;

  return (
    <>
      <Card 
        className={cn(
          "task-card cursor-move hover:shadow-md transition-all duration-200 border-l-4",
          getPriorityColor(task.priority),
          isDragging && "shadow-lg rotate-3 scale-105",
          task.status === 'done' && "opacity-75"
        )}
        onClick={() => setShowEditForm(true)}
        data-testid={`task-card-${task.id}`}
      >
        <CardContent className="p-4">
          {/* Priority Badge */}
          <div className="flex items-start justify-between mb-3">
            {getPriorityBadge(task.priority)}
            <Button variant="ghost" size="sm" className="h-auto p-1">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </div>

          {/* Task Title and Description */}
          <div className="mb-3">
            <h4 className={cn(
              "font-medium text-foreground mb-2",
              task.status === 'done' && "line-through"
            )}>
              {task.title}
            </h4>
            {task.description && (
              <p className="text-sm text-muted-foreground line-clamp-2">
                {task.description}
              </p>
            )}
          </div>

          {/* Progress Bar (if subtasks exist) */}
          {totalSubtasks > 0 && (
            <div className="mb-3">
              <div className="flex items-center justify-between mb-1 text-xs text-muted-foreground">
                <span>Progress</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} className="h-1.5" />
            </div>
          )}

          {/* Task Meta */}
          <div className="flex items-center justify-between text-sm mb-3">
            <div className="flex items-center space-x-3 text-muted-foreground">
              {/* Attachments */}
              <div className="flex items-center space-x-1">
                <Paperclip className="h-4 w-4" />
                <span>0</span>
              </div>
              
              {/* Comments */}
              <div className="flex items-center space-x-1">
                <MessageCircle className="h-4 w-4" />
                <span>{task.comments?.length || 0}</span>
              </div>
              
              {/* Subtasks */}
              {totalSubtasks > 0 && (
                <div className="flex items-center space-x-1">
                  <CheckSquare className="h-4 w-4" />
                  <span>{completedSubtasks}/{totalSubtasks}</span>
                </div>
              )}
            </div>

            {/* Assignee Avatar */}
            {task.assignee && (
              <Avatar className="h-6 w-6" data-testid={`assignee-${task.assignee.id}`}>
                <AvatarImage src={task.assignee.avatar} />
                <AvatarFallback className="text-xs">
                  {getInitials(task.assignee.name)}
                </AvatarFallback>
              </Avatar>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-3 border-t border-border">
            {/* Due Date */}
            {dueDate && (
              <div className={cn(
                "flex items-center space-x-1",
                dueDate.isOverdue && task.status !== 'done' && "text-red-500"
              )}>
                {dueDate.isOverdue && task.status !== 'done' ? (
                  <Clock className="h-3 w-3" />
                ) : (
                  <Calendar className="h-3 w-3" />
                )}
                <span>{dueDate.formatted}</span>
              </div>
            )}

            {/* Task Status Indicator */}
            {task.status === 'done' && (
              <div className="flex items-center space-x-1 text-green-500">
                <CheckSquare className="h-3 w-3" />
                <span>Completed</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Edit Task Modal */}
      {showEditForm && (
        <TaskForm
          projectId={projectId}
          task={task}
          onClose={() => setShowEditForm(false)}
          onSuccess={() => setShowEditForm(false)}
        />
      )}
    </>
  );
};
