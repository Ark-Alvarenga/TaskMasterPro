import React from 'react';
import { Draggable } from '@hello-pangea/dnd';
import { TaskCard } from './task-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Task, TaskStatus } from '@/types';
import { Plus, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ColumnProps {
  id: TaskStatus;
  title: string;
  tasks: Task[];
  onAddTask: () => void;
  isDragOver?: boolean;
  projectId: string;
}

const getColumnStyles = (status: TaskStatus) => {
  switch (status) {
    case 'todo':
      return {
        indicator: 'bg-gray-400',
        headerBg: 'bg-gray-50 dark:bg-gray-900/50',
      };
    case 'in_progress':
      return {
        indicator: 'bg-blue-500',
        headerBg: 'bg-blue-50 dark:bg-blue-900/20',
      };
    case 'done':
      return {
        indicator: 'bg-green-500',
        headerBg: 'bg-green-50 dark:bg-green-900/20',
      };
    default:
      return {
        indicator: 'bg-gray-400',
        headerBg: 'bg-gray-50 dark:bg-gray-900/50',
      };
  }
};

export const Column: React.FC<ColumnProps> = ({ 
  id, 
  title, 
  tasks, 
  onAddTask, 
  isDragOver = false,
  projectId 
}) => {
  const styles = getColumnStyles(id);

  return (
    <Card 
      className={cn(
        "bg-card transition-colors",
        isDragOver && "ring-2 ring-primary ring-opacity-50"
      )}
      data-testid={`column-${id}`}
    >
      {/* Column Header */}
      <div className={cn("p-4 border-b border-border", styles.headerBg)}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <div className={cn("w-3 h-3 rounded-full", styles.indicator)}></div>
            <h3 className="font-semibold text-foreground">{title}</h3>
            <Badge variant="secondary" data-testid={`task-count-${id}`}>
              {tasks.length}
            </Badge>
          </div>
          <Button variant="ghost" size="sm">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Tasks */}
      <div 
        className={cn(
          "p-4 space-y-3 min-h-[500px] transition-colors",
          isDragOver && "bg-muted/50"
        )}
        data-testid={`task-list-${id}`}
      >
        {tasks.map((task, index) => (
          <Draggable key={task.id} draggableId={task.id} index={index}>
            {(provided, snapshot) => (
              <div
                ref={provided.innerRef}
                {...provided.draggableProps}
                {...provided.dragHandleProps}
                className={cn(
                  "transition-transform",
                  snapshot.isDragging && "rotate-3 scale-105"
                )}
                style={{
                  ...provided.draggableProps.style,
                }}
              >
                <TaskCard 
                  task={task} 
                  projectId={projectId}
                  isDragging={snapshot.isDragging}
                />
              </div>
            )}
          </Draggable>
        ))}

        {/* Add Task Button */}
        <Button
          variant="outline"
          className="w-full border-dashed border-2 hover:border-primary"
          onClick={onAddTask}
          data-testid={`button-add-task-${id}`}
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Task
        </Button>
      </div>
    </Card>
  );
};
