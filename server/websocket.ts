import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { AuthService } from './auth';
import { storage } from './storage';

export interface WebSocketMessage {
  type: string;
  payload: any;
  projectId?: string;
}

export interface AuthenticatedWebSocket extends WebSocket {
  userId?: string;
  projectIds?: Set<string>;
}

export class WebSocketService {
  private wss: WebSocketServer;
  private clients: Map<string, AuthenticatedWebSocket[]> = new Map();

  constructor(server: Server) {
    this.wss = new WebSocketServer({ 
      server, 
      path: '/ws',
      verifyClient: this.verifyClient.bind(this)
    });

    this.wss.on('connection', this.handleConnection.bind(this));
  }

  private async verifyClient(info: any): Promise<boolean> {
    try {
      const url = new URL(info.req.url, `http://${info.req.headers.host}`);
      const token = url.searchParams.get('token');
      
      if (!token) {
        return false;
      }

      const decoded = AuthService.verifyToken(token);
      return decoded !== null;
    } catch (error) {
      return false;
    }
  }

  private async handleConnection(ws: AuthenticatedWebSocket, req: any) {
    try {
      const url = new URL(req.url, `http://${req.headers.host}`);
      const token = url.searchParams.get('token');
      
      if (!token) {
        ws.close(1008, 'Token required');
        return;
      }

      const decoded = AuthService.verifyToken(token);
      if (!decoded) {
        ws.close(1008, 'Invalid token');
        return;
      }

      const user = await storage.getUser(decoded.userId);
      if (!user) {
        ws.close(1008, 'User not found');
        return;
      }

      ws.userId = user.id;
      ws.projectIds = new Set();

      // Add client to user's connections
      if (!this.clients.has(user.id)) {
        this.clients.set(user.id, []);
      }
      this.clients.get(user.id)!.push(ws);

      ws.on('message', (data: Buffer) => {
        this.handleMessage(ws, data);
      });

      ws.on('close', () => {
        this.handleDisconnection(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.handleDisconnection(ws);
      });

      // Send connection confirmation
      this.sendToClient(ws, {
        type: 'connected',
        payload: { userId: user.id, name: user.name }
      });

    } catch (error) {
      console.error('WebSocket connection error:', error);
      ws.close(1011, 'Internal server error');
    }
  }

  private async handleMessage(ws: AuthenticatedWebSocket, data: Buffer) {
    try {
      const message: WebSocketMessage = JSON.parse(data.toString());
      
      switch (message.type) {
        case 'join_project':
          await this.handleJoinProject(ws, message.payload.projectId);
          break;
        case 'leave_project':
          this.handleLeaveProject(ws, message.payload.projectId);
          break;
        case 'task_moved':
          await this.handleTaskMoved(ws, message);
          break;
        case 'task_created':
          await this.handleTaskCreated(ws, message);
          break;
        case 'task_updated':
          await this.handleTaskUpdated(ws, message);
          break;
        case 'task_deleted':
          await this.handleTaskDeleted(ws, message);
          break;
        case 'project_message':
          await this.handleProjectMessage(ws, message);
          break;
        default:
          console.warn('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
      this.sendToClient(ws, {
        type: 'error',
        payload: { message: 'Invalid message format' }
      });
    }
  }

  private async handleJoinProject(ws: AuthenticatedWebSocket, projectId: string) {
    if (!ws.userId) return;

    try {
      // Verify user has access to project
      const project = await storage.getProject(projectId);
      if (!project) {
        this.sendToClient(ws, {
          type: 'error',
          payload: { message: 'Project not found' }
        });
        return;
      }

      const hasAccess = project.ownerId === ws.userId || 
        project.members.some(m => m.userId === ws.userId);

      if (!hasAccess) {
        this.sendToClient(ws, {
          type: 'error',
          payload: { message: 'Access denied' }
        });
        return;
      }

      ws.projectIds!.add(projectId);
      
      this.sendToClient(ws, {
        type: 'project_joined',
        payload: { projectId }
      });

      // Notify other project members that user joined
      this.broadcastToProject(projectId, {
        type: 'user_joined_project',
        payload: { 
          userId: ws.userId,
          projectId 
        }
      }, ws.userId);

    } catch (error) {
      console.error('Error joining project:', error);
      this.sendToClient(ws, {
        type: 'error',
        payload: { message: 'Failed to join project' }
      });
    }
  }

  private handleLeaveProject(ws: AuthenticatedWebSocket, projectId: string) {
    if (!ws.userId || !ws.projectIds) return;

    ws.projectIds.delete(projectId);
    
    this.sendToClient(ws, {
      type: 'project_left',
      payload: { projectId }
    });

    // Notify other project members that user left
    this.broadcastToProject(projectId, {
      type: 'user_left_project',
      payload: { 
        userId: ws.userId,
        projectId 
      }
    }, ws.userId);
  }

  private async handleTaskMoved(ws: AuthenticatedWebSocket, message: WebSocketMessage) {
    if (!ws.userId || !message.projectId) return;

    try {
      const { taskId, status, position } = message.payload;
      
      // Update task in database
      await storage.updateTaskPosition(taskId, position, status);
      
      // Log activity
      await storage.logActivity({
        projectId: message.projectId,
        userId: ws.userId,
        action: 'moved_task',
        entityType: 'task',
        entityId: taskId,
        metadata: { status, position }
      });

      // Broadcast to all project members
      this.broadcastToProject(message.projectId, {
        type: 'task_moved',
        payload: { taskId, status, position, movedBy: ws.userId }
      });

    } catch (error) {
      console.error('Error handling task move:', error);
      this.sendToClient(ws, {
        type: 'error',
        payload: { message: 'Failed to move task' }
      });
    }
  }

  private async handleTaskCreated(ws: AuthenticatedWebSocket, message: WebSocketMessage) {
    if (!ws.userId || !message.projectId) return;

    try {
      // Log activity
      await storage.logActivity({
        projectId: message.projectId,
        userId: ws.userId,
        action: 'created_task',
        entityType: 'task',
        entityId: message.payload.taskId,
        metadata: { title: message.payload.title }
      });

      // Broadcast to all project members
      this.broadcastToProject(message.projectId, {
        type: 'task_created',
        payload: { ...message.payload, createdBy: ws.userId }
      });

    } catch (error) {
      console.error('Error handling task creation:', error);
    }
  }

  private async handleTaskUpdated(ws: AuthenticatedWebSocket, message: WebSocketMessage) {
    if (!ws.userId || !message.projectId) return;

    try {
      // Log activity
      await storage.logActivity({
        projectId: message.projectId,
        userId: ws.userId,
        action: 'updated_task',
        entityType: 'task',
        entityId: message.payload.taskId,
        metadata: message.payload.changes
      });

      // Broadcast to all project members
      this.broadcastToProject(message.projectId, {
        type: 'task_updated',
        payload: { ...message.payload, updatedBy: ws.userId }
      });

    } catch (error) {
      console.error('Error handling task update:', error);
    }
  }

  private async handleTaskDeleted(ws: AuthenticatedWebSocket, message: WebSocketMessage) {
    if (!ws.userId || !message.projectId) return;

    try {
      // Log activity
      await storage.logActivity({
        projectId: message.projectId,
        userId: ws.userId,
        action: 'deleted_task',
        entityType: 'task',
        entityId: message.payload.taskId,
        metadata: { title: message.payload.title }
      });

      // Broadcast to all project members
      this.broadcastToProject(message.projectId, {
        type: 'task_deleted',
        payload: { ...message.payload, deletedBy: ws.userId }
      });

    } catch (error) {
      console.error('Error handling task deletion:', error);
    }
  }

  private async handleProjectMessage(ws: AuthenticatedWebSocket, message: WebSocketMessage) {
    if (!ws.userId || !message.projectId) return;

    try {
      const { content } = message.payload;
      
      // Save message to database
      const newMessage = await storage.createMessage({
        projectId: message.projectId,
        userId: ws.userId,
        content
      });

      const user = await storage.getUser(ws.userId);
      
      // Broadcast to all project members
      this.broadcastToProject(message.projectId, {
        type: 'project_message',
        payload: {
          id: newMessage.id,
          content: newMessage.content,
          createdAt: newMessage.createdAt,
          user: {
            id: user!.id,
            name: user!.name,
            avatar: user!.avatar
          }
        }
      });

    } catch (error) {
      console.error('Error handling project message:', error);
      this.sendToClient(ws, {
        type: 'error',
        payload: { message: 'Failed to send message' }
      });
    }
  }

  private handleDisconnection(ws: AuthenticatedWebSocket) {
    if (!ws.userId) return;

    // Remove from clients map
    const userClients = this.clients.get(ws.userId);
    if (userClients) {
      const index = userClients.indexOf(ws);
      if (index > -1) {
        userClients.splice(index, 1);
      }
      
      if (userClients.length === 0) {
        this.clients.delete(ws.userId);
      }
    }

    // Notify projects that user disconnected
    if (ws.projectIds) {
      const projectIdsArray = Array.from(ws.projectIds);
      for (const projectId of projectIdsArray) {
        this.broadcastToProject(projectId, {
          type: 'user_disconnected',
          payload: { userId: ws.userId, projectId }
        }, ws.userId);
      }
    }
  }

  private sendToClient(ws: AuthenticatedWebSocket, message: WebSocketMessage) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private async broadcastToProject(projectId: string, message: WebSocketMessage, excludeUserId?: string) {
    try {
      const project = await storage.getProject(projectId);
      if (!project) return;

      // Get all user IDs who should receive this message
      const userIds = [project.ownerId, ...project.members.map(m => m.userId)];
      
      for (const userId of userIds) {
        if (excludeUserId && userId === excludeUserId) continue;
        
        const userClients = this.clients.get(userId);
        if (userClients) {
          for (const client of userClients) {
            if (client.projectIds?.has(projectId)) {
              this.sendToClient(client, message);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error broadcasting to project:', error);
    }
  }

  public getConnectedUsers(projectId: string): string[] {
    const connectedUsers: string[] = [];
    
    const entries = Array.from(this.clients.entries());
    for (const [userId, clients] of entries) {
      const hasActiveConnection = clients.some((client: AuthenticatedWebSocket) => 
        client.projectIds?.has(projectId) && client.readyState === WebSocket.OPEN
      );
      
      if (hasActiveConnection) {
        connectedUsers.push(userId);
      }
    }
    
    return connectedUsers;
  }
}

let websocketService: WebSocketService;

export const initializeWebSocket = (server: Server) => {
  websocketService = new WebSocketService(server);
  return websocketService;
};

export const getWebSocketService = () => websocketService;
