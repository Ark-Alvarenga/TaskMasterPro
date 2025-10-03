export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  owner?: User;
  members?: ProjectMember[];
  tasks?: Task[];
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  role: 'admin' | 'member' | 'viewer';
  joinedAt: string;
  user: User;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: 'todo' | 'in_progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  projectId: string;
  assigneeId?: string;
  createdById: string;
  dueDate?: string;
  position: number;
  createdAt: string;
  updatedAt: string;
  assignee?: User;
  createdBy?: User;
  comments?: TaskComment[];
  project?: Project;
}

export interface TaskComment {
  id: string;
  taskId: string;
  userId: string;
  content: string;
  createdAt: string;
  user: User;
}

export interface Message {
  id: string;
  projectId: string;
  userId: string;
  content: string;
  createdAt: string;
  user: User;
}

export interface ActivityLog {
  id: string;
  projectId: string;
  userId: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: any;
  createdAt: string;
  user: User;
}

export interface ProjectAnalytics {
  totalTasks: number;
  completedTasks: number;
  tasksByStatus: { status: string; count: number }[];
  tasksByPriority: { priority: string; count: number }[];
}

export interface UserStats {
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface WebSocketMessage {
  type: string;
  payload: any;
  projectId?: string;
}

export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type UserRole = 'admin' | 'member' | 'viewer';
