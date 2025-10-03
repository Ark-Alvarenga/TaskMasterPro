import { useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { WebSocketClient } from '../lib/websocket';
import { AuthStorage } from '../lib/auth';
import { useToast } from './use-toast';

export const useWebSocket = (projectId?: string) => {
  const wsRef = useRef<WebSocketClient | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Initialize WebSocket connection
  useEffect(() => {
    const token = AuthStorage.getToken();
    if (!token) return;

    wsRef.current = new WebSocketClient(token);
    
    const setupListeners = () => {
      if (!wsRef.current) return;

      // Connection events
      wsRef.current.on('connected', (data) => {
        console.log('Connected to WebSocket as:', data.name);
      });

      // Task events
      wsRef.current.on('task_moved', (data) => {
        // Invalidate tasks query to refetch
        if (data.projectId) {
          queryClient.invalidateQueries({
            queryKey: ['/api/projects', data.projectId, 'tasks']
          });
        }
      });

      wsRef.current.on('task_created', (data) => {
        if (data.projectId) {
          queryClient.invalidateQueries({
            queryKey: ['/api/projects', data.projectId, 'tasks']
          });
        }
        
        toast({
          title: "New task created",
          description: `${data.createdBy?.name || 'Someone'} created "${data.title}"`,
        });
      });

      wsRef.current.on('task_updated', (data) => {
        if (data.projectId) {
          queryClient.invalidateQueries({
            queryKey: ['/api/projects', data.projectId, 'tasks']
          });
        }
      });

      wsRef.current.on('task_deleted', (data) => {
        if (data.projectId) {
          queryClient.invalidateQueries({
            queryKey: ['/api/projects', data.projectId, 'tasks']
          });
        }
        
        toast({
          title: "Task deleted",
          description: `"${data.title}" was removed`,
        });
      });

      // Chat messages
      wsRef.current.on('project_message', (data) => {
        queryClient.invalidateQueries({
          queryKey: ['/api/projects', projectId, 'messages']
        });
      });

      // User presence events
      wsRef.current.on('user_joined_project', (data) => {
        toast({
          title: "User joined",
          description: `${data.userName || 'Someone'} joined the project`,
        });
      });

      wsRef.current.on('user_left_project', (data) => {
        toast({
          title: "User left",
          description: `${data.userName || 'Someone'} left the project`,
        });
      });

      // Error handling
      wsRef.current.on('error', (data) => {
        toast({
          variant: "destructive",
          title: "Connection error",
          description: data.message,
        });
      });
    };

    wsRef.current.connect()
      .then(() => {
        setupListeners();
        // Join project if specified
        if (projectId) {
          wsRef.current?.joinProject(projectId);
        }
      })
      .catch((error) => {
        console.error('Failed to connect to WebSocket:', error);
        toast({
          variant: "destructive",
          title: "Connection failed",
          description: "Unable to connect to real-time updates",
        });
      });

    return () => {
      if (wsRef.current) {
        wsRef.current.disconnect();
        wsRef.current = null;
      }
    };
  }, [queryClient, toast]);

  // Join/leave project
  useEffect(() => {
    if (wsRef.current?.isConnected() && projectId) {
      wsRef.current.joinProject(projectId);
      
      return () => {
        if (wsRef.current?.isConnected() && projectId) {
          wsRef.current.leaveProject(projectId);
        }
      };
    }
  }, [projectId]);

  // WebSocket actions
  const sendMessage = useCallback((content: string) => {
    if (wsRef.current && projectId) {
      wsRef.current.sendProjectMessage(projectId, content);
    }
  }, [projectId]);

  const notifyTaskMoved = useCallback((taskId: string, status: string, position: number) => {
    if (wsRef.current && projectId) {
      wsRef.current.notifyTaskMoved(projectId, taskId, status, position);
    }
  }, [projectId]);

  const notifyTaskCreated = useCallback((task: any) => {
    if (wsRef.current && projectId) {
      wsRef.current.notifyTaskCreated(projectId, task);
    }
  }, [projectId]);

  const notifyTaskUpdated = useCallback((taskId: string, changes: any) => {
    if (wsRef.current && projectId) {
      wsRef.current.notifyTaskUpdated(projectId, taskId, changes);
    }
  }, [projectId]);

  const notifyTaskDeleted = useCallback((taskId: string, title: string) => {
    if (wsRef.current && projectId) {
      wsRef.current.notifyTaskDeleted(projectId, taskId, title);
    }
  }, [projectId]);

  return {
    isConnected: wsRef.current?.isConnected() || false,
    sendMessage,
    notifyTaskMoved,
    notifyTaskCreated,
    notifyTaskUpdated,
    notifyTaskDeleted,
  };
};
