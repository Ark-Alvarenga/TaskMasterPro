import { WebSocketMessage } from '../types';

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private url: string;
  private token: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private listeners: Map<string, ((message: any) => void)[]> = new Map();

  constructor(token: string) {
    this.token = token;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    this.url = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);

        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.reconnectAttempts = 0;
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message: WebSocketMessage = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (error) {
            console.error('Error parsing WebSocket message:', error);
          }
        };

        this.ws.onclose = (event) => {
          console.log('WebSocket disconnected:', event.code, event.reason);
          this.ws = null;
          
          // Attempt to reconnect if not closed intentionally
          if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.scheduleReconnect();
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };

      } catch (error) {
        reject(error);
      }
    });
  }

  private scheduleReconnect(): void {
    setTimeout(() => {
      this.reconnectAttempts++;
      console.log(`Attempting to reconnect... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      this.connect().catch(() => {
        // Reconnection failed, will try again if within limits
      });
    }, this.reconnectDelay * Math.pow(2, this.reconnectAttempts));
  }

  private handleMessage(message: WebSocketMessage): void {
    const listeners = this.listeners.get(message.type) || [];
    listeners.forEach(listener => {
      try {
        listener(message.payload);
      } catch (error) {
        console.error('Error in WebSocket message listener:', error);
      }
    });
  }

  on(messageType: string, listener: (payload: any) => void): void {
    if (!this.listeners.has(messageType)) {
      this.listeners.set(messageType, []);
    }
    this.listeners.get(messageType)!.push(listener);
  }

  off(messageType: string, listener: (payload: any) => void): void {
    const listeners = this.listeners.get(messageType);
    if (listeners) {
      const index = listeners.indexOf(listener);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  send(message: WebSocketMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    } else {
      console.warn('WebSocket not connected, message not sent:', message);
    }
  }

  joinProject(projectId: string): void {
    this.send({
      type: 'join_project',
      payload: { projectId }
    });
  }

  leaveProject(projectId: string): void {
    this.send({
      type: 'leave_project',
      payload: { projectId }
    });
  }

  sendProjectMessage(projectId: string, content: string): void {
    this.send({
      type: 'project_message',
      projectId,
      payload: { content }
    });
  }

  notifyTaskMoved(projectId: string, taskId: string, status: string, position: number): void {
    this.send({
      type: 'task_moved',
      projectId,
      payload: { taskId, status, position }
    });
  }

  notifyTaskCreated(projectId: string, task: any): void {
    this.send({
      type: 'task_created',
      projectId,
      payload: { taskId: task.id, title: task.title }
    });
  }

  notifyTaskUpdated(projectId: string, taskId: string, changes: any): void {
    this.send({
      type: 'task_updated',
      projectId,
      payload: { taskId, changes }
    });
  }

  notifyTaskDeleted(projectId: string, taskId: string, title: string): void {
    this.send({
      type: 'task_deleted',
      projectId,
      payload: { taskId, title }
    });
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close(1000, 'Client disconnecting');
      this.ws = null;
    }
    this.listeners.clear();
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}
