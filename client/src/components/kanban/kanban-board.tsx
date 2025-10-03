import React, { useState } from 'react';
import { DragDropContext, Droppable, DropResult } from '@hello-pangea/dnd';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Column } from './column';
import { TaskForm } from '../tasks/task-form';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useWebSocket } from '@/hooks/use-websocket';
import { apiRequest } from '@/lib/queryClient';
import { Task, TaskStatus } from '@/types';

interface KanbanBoardProps {
  projectId: string;
  tasks: Task[];
  isLoading?: boolean;
}

const COLUMNS: { id: TaskStatus; title: string; color: string }[] = [
  { id: 'todo', title: 'To Do', color: 'bg-gray-100' },
  { id: 'in_progress', title: 'In Progress', color: 'bg-blue-100' },
  { id: 'done', title: 'Done', color: 'bg-green-100' },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ 
  projectId, 
  tasks, 
  isLoading = false 
}) => {
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [selectedColumn, setSelectedColumn] = useState<TaskStatus>('todo');
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { notifyTaskMoved } = useWebSocket(projectId);

  // Group tasks by status
  const tasksByStatus = React.useMemo(() => {
    const grouped: Record<TaskStatus, Task[]> = {
      todo: [],
      in_progress: [],
      done: [],
    };

    tasks.forEach(task => {
      if (grouped[task.status]) {
        grouped[task.status].push(task);
      }
    });

    // Sort tasks by position within each column
    Object.keys(grouped).forEach(status => {
      grouped[status as TaskStatus].sort((a, b) => a.position - b.position);
    });

    return grouped;
  }, [tasks]);

  // Move task mutation
  const moveTaskMutation = useMutation({
    mutationFn: async ({ taskId, status, position }: { 
      taskId: string; 
      status: TaskStatus; 
      position: number;
    }) => {
      const response = await apiRequest('PUT', `/api/tasks/${taskId}/position`, {
        status,
        position,
      });
      return response.json();
    },
    onSuccess: (_, variables) => {
      // Optimistically update the cache
      queryClient.invalidateQueries({ 
        queryKey: ['/api/projects', projectId, 'tasks'] 
      });
      
      // Notify other clients via WebSocket
      notifyTaskMoved(variables.taskId, variables.status, variables.position);
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Failed to move task",
        description: error.message,
      });
    },
  });

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) {
      return;
    }

    const { source, destination, draggableId } = result;
    
    // If dropped in the same position, do nothing
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) {
      return;
    }

    const sourceStatus = source.droppableId as TaskStatus;
    const destStatus = destination.droppableId as TaskStatus;
    const taskId = draggableId;

    // Calculate new position
    const destTasks = tasksByStatus[destStatus];
    let newPosition = destination.index;
    
    // If moving within the same column, adjust position based on other tasks
    if (sourceStatus === destStatus) {
      // Remove the task from its current position for calculation
      const filteredTasks = destTasks.filter(t => t.id !== taskId);
      newPosition = destination.index;
    } else {
      // Moving to a different column
      newPosition = destination.index;
    }

    // Perform the move
    moveTaskMutation.mutate({
      taskId,
      status: destStatus,
      position: newPosition,
    });
  };

  const handleAddTask = (columnId: TaskStatus) => {
    setSelectedColumn(columnId);
    setShowTaskForm(true);
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="flex space-x-6 overflow-x-auto">
          {COLUMNS.map(column => (
            <div key={column.id} className="flex-shrink-0 w-80">
              <div className="bg-card rounded-lg border border-border">
                <div className="p-4 border-b border-border">
                  <Skeleton className="h-6 w-24" />
                </div>
                <div className="p-4 space-y-3">
                  {[...Array(2)].map((_, i) => (
                    <Skeleton key={i} className="h-32 w-full" />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col" data-testid="kanban-board">
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="flex-1 overflow-x-auto">
          <div className="flex space-x-6 p-6 min-w-max">
            {COLUMNS.map(column => (
              <Droppable key={column.id} droppableId={column.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className="flex-shrink-0 w-80"
                  >
                    <Column
                      id={column.id}
                      title={column.title}
                      tasks={tasksByStatus[column.id]}
                      onAddTask={() => handleAddTask(column.id)}
                      isDragOver={snapshot.isDraggingOver}
                      projectId={projectId}
                    />
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            ))}
          </div>
        </div>
      </DragDropContext>

      {/* Task Form Modal */}
      {showTaskForm && (
        <TaskForm
          projectId={projectId}
          defaultStatus={selectedColumn}
          onClose={() => setShowTaskForm(false)}
          onSuccess={() => setShowTaskForm(false)}
        />
      )}
    </div>
  );
};
