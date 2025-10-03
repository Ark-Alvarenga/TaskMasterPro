import { 
  users, projects, tasks, projectMembers, taskComments, messages, activityLogs,
  type User, type InsertUser, type Project, type InsertProject, 
  type Task, type InsertTask, type ProjectMember, type InsertProjectMember,
  type TaskComment, type InsertTaskComment, type Message, type InsertMessage,
  type ActivityLog, type InsertActivityLog, type ProjectWithMembers, 
  type TaskWithDetails
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql, count } from "drizzle-orm";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<InsertUser>): Promise<User>;

  // Project methods
  getProject(id: string): Promise<ProjectWithMembers | undefined>;
  getProjectsByUserId(userId: string): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, updates: Partial<InsertProject>): Promise<Project>;
  deleteProject(id: string): Promise<void>;

  // Project member methods
  addProjectMember(member: InsertProjectMember): Promise<ProjectMember>;
  removeProjectMember(projectId: string, userId: string): Promise<void>;
  getProjectMembers(projectId: string): Promise<(ProjectMember & { user: User })[]>;
  updateProjectMemberRole(projectId: string, userId: string, role: 'admin' | 'member' | 'viewer'): Promise<void>;

  // Task methods
  getTask(id: string): Promise<TaskWithDetails | undefined>;
  getTasksByProjectId(projectId: string): Promise<Task[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, updates: Partial<InsertTask>): Promise<Task>;
  deleteTask(id: string): Promise<void>;
  updateTaskPosition(id: string, position: number, status: 'todo' | 'in_progress' | 'done'): Promise<Task>;

  // Task comment methods
  getTaskComments(taskId: string): Promise<(TaskComment & { user: User })[]>;
  addTaskComment(comment: InsertTaskComment): Promise<TaskComment>;
  deleteTaskComment(id: string): Promise<void>;

  // Message methods
  getProjectMessages(projectId: string, limit?: number): Promise<(Message & { user: User })[]>;
  createMessage(message: InsertMessage): Promise<Message>;

  // Activity log methods
  getProjectActivity(projectId: string, limit?: number): Promise<(ActivityLog & { user: User })[]>;
  logActivity(activity: InsertActivityLog): Promise<ActivityLog>;

  // Analytics methods
  getProjectAnalytics(projectId: string): Promise<{
    totalTasks: number;
    completedTasks: number;
    tasksByStatus: { status: string; count: number }[];
    tasksByPriority: { priority: string; count: number }[];
  }>;
  
  getUserTaskStats(userId: string): Promise<{
    totalTasks: number;
    completedTasks: number;
    overdueTasks: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<InsertUser>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async getProject(id: string): Promise<ProjectWithMembers | undefined> {
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, id));

    if (!project) return undefined;

    const owner = await this.getUser(project.ownerId);
    const members = await this.getProjectMembers(id);
    const projectTasks = await this.getTasksByProjectId(id);

    return {
      ...project,
      owner: owner!,
      members,
      tasks: projectTasks,
    };
  }

  async getProjectsByUserId(userId: string): Promise<Project[]> {
    const ownedProjects = await db
      .select()
      .from(projects)
      .where(eq(projects.ownerId, userId));

    const memberProjects = await db
      .select({ 
        id: projects.id,
        name: projects.name,
        description: projects.description,
        ownerId: projects.ownerId,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt
      })
      .from(projects)
      .innerJoin(projectMembers, eq(projects.id, projectMembers.projectId))
      .where(eq(projectMembers.userId, userId));

    // Combine and deduplicate
    const allProjects = [...ownedProjects, ...memberProjects];
    const uniqueProjects = allProjects.filter((project, index, self) => 
      index === self.findIndex(p => p.id === project.id)
    );

    return uniqueProjects;
  }

  async createProject(project: InsertProject): Promise<Project> {
    const [newProject] = await db
      .insert(projects)
      .values(project)
      .returning();
    return newProject;
  }

  async updateProject(id: string, updates: Partial<InsertProject>): Promise<Project> {
    const [project] = await db
      .update(projects)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return project;
  }

  async deleteProject(id: string): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  async addProjectMember(member: InsertProjectMember): Promise<ProjectMember> {
    const [newMember] = await db
      .insert(projectMembers)
      .values(member)
      .returning();
    return newMember;
  }

  async removeProjectMember(projectId: string, userId: string): Promise<void> {
    await db
      .delete(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, projectId),
          eq(projectMembers.userId, userId)
        )
      );
  }

  async getProjectMembers(projectId: string): Promise<(ProjectMember & { user: User })[]> {
    const members = await db
      .select({
        id: projectMembers.id,
        projectId: projectMembers.projectId,
        userId: projectMembers.userId,
        role: projectMembers.role,
        joinedAt: projectMembers.joinedAt,
        user: users,
      })
      .from(projectMembers)
      .innerJoin(users, eq(projectMembers.userId, users.id))
      .where(eq(projectMembers.projectId, projectId));

    return members;
  }

  async updateProjectMemberRole(projectId: string, userId: string, role: 'admin' | 'member' | 'viewer'): Promise<void> {
    await db
      .update(projectMembers)
      .set({ role })
      .where(
        and(
          eq(projectMembers.projectId, projectId),
          eq(projectMembers.userId, userId)
        )
      );
  }

  async getTask(id: string): Promise<TaskWithDetails | undefined> {
    const result = await db
      .select({
        id: tasks.id,
        title: tasks.title,
        description: tasks.description,
        status: tasks.status,
        priority: tasks.priority,
        projectId: tasks.projectId,
        assigneeId: tasks.assigneeId,
        createdById: tasks.createdById,
        dueDate: tasks.dueDate,
        position: tasks.position,
        createdAt: tasks.createdAt,
        updatedAt: tasks.updatedAt,
        project: projects,
        assignee: users,
        createdBy: users,
      })
      .from(tasks)
      .innerJoin(projects, eq(tasks.projectId, projects.id))
      .leftJoin(users, eq(tasks.assigneeId, users.id))
      .innerJoin(users, eq(tasks.createdById, users.id))
      .where(eq(tasks.id, id));

    const task = result[0];
    if (!task) return undefined;

    const comments = await this.getTaskComments(id);

    return {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      projectId: task.projectId,
      assigneeId: task.assigneeId,
      createdById: task.createdById,
      dueDate: task.dueDate,
      position: task.position,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      project: task.project,
      assignee: task.assignee || undefined,
      createdBy: task.createdBy,
      comments,
    };
  }

  async getTasksByProjectId(projectId: string): Promise<Task[]> {
    const projectTasks = await db
      .select()
      .from(tasks)
      .where(eq(tasks.projectId, projectId))
      .orderBy(tasks.position);

    return projectTasks;
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [newTask] = await db
      .insert(tasks)
      .values(task)
      .returning();
    return newTask;
  }

  async updateTask(id: string, updates: Partial<InsertTask>): Promise<Task> {
    const [task] = await db
      .update(tasks)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(tasks.id, id))
      .returning();
    return task;
  }

  async deleteTask(id: string): Promise<void> {
    await db.delete(tasks).where(eq(tasks.id, id));
  }

  async updateTaskPosition(id: string, position: number, status: 'todo' | 'in_progress' | 'done'): Promise<Task> {
    const [task] = await db
      .update(tasks)
      .set({ position, status, updatedAt: new Date() })
      .where(eq(tasks.id, id))
      .returning();
    return task;
  }

  async getTaskComments(taskId: string): Promise<(TaskComment & { user: User })[]> {
    const comments = await db
      .select({
        id: taskComments.id,
        taskId: taskComments.taskId,
        userId: taskComments.userId,
        content: taskComments.content,
        createdAt: taskComments.createdAt,
        user: users,
      })
      .from(taskComments)
      .innerJoin(users, eq(taskComments.userId, users.id))
      .where(eq(taskComments.taskId, taskId))
      .orderBy(desc(taskComments.createdAt));

    return comments;
  }

  async addTaskComment(comment: InsertTaskComment): Promise<TaskComment> {
    const [newComment] = await db
      .insert(taskComments)
      .values(comment)
      .returning();
    return newComment;
  }

  async deleteTaskComment(id: string): Promise<void> {
    await db.delete(taskComments).where(eq(taskComments.id, id));
  }

  async getProjectMessages(projectId: string, limit: number = 50): Promise<(Message & { user: User })[]> {
    const projectMessages = await db
      .select({
        id: messages.id,
        projectId: messages.projectId,
        userId: messages.userId,
        content: messages.content,
        createdAt: messages.createdAt,
        user: users,
      })
      .from(messages)
      .innerJoin(users, eq(messages.userId, users.id))
      .where(eq(messages.projectId, projectId))
      .orderBy(desc(messages.createdAt))
      .limit(limit);

    return projectMessages.reverse();
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db
      .insert(messages)
      .values(message)
      .returning();
    return newMessage;
  }

  async getProjectActivity(projectId: string, limit: number = 20): Promise<(ActivityLog & { user: User })[]> {
    const activity = await db
      .select({
        id: activityLogs.id,
        projectId: activityLogs.projectId,
        userId: activityLogs.userId,
        action: activityLogs.action,
        entityType: activityLogs.entityType,
        entityId: activityLogs.entityId,
        metadata: activityLogs.metadata,
        createdAt: activityLogs.createdAt,
        user: users,
      })
      .from(activityLogs)
      .innerJoin(users, eq(activityLogs.userId, users.id))
      .where(eq(activityLogs.projectId, projectId))
      .orderBy(desc(activityLogs.createdAt))
      .limit(limit);

    return activity;
  }

  async logActivity(activity: InsertActivityLog): Promise<ActivityLog> {
    const [newActivity] = await db
      .insert(activityLogs)
      .values(activity)
      .returning();
    return newActivity;
  }

  async getProjectAnalytics(projectId: string): Promise<{
    totalTasks: number;
    completedTasks: number;
    tasksByStatus: { status: string; count: number }[];
    tasksByPriority: { priority: string; count: number }[];
  }> {
    const [totalTasks] = await db
      .select({ count: count() })
      .from(tasks)
      .where(eq(tasks.projectId, projectId));

    const [completedTasks] = await db
      .select({ count: count() })
      .from(tasks)
      .where(
        and(
          eq(tasks.projectId, projectId),
          eq(tasks.status, 'done')
        )
      );

    const tasksByStatus = await db
      .select({
        status: tasks.status,
        count: count(),
      })
      .from(tasks)
      .where(eq(tasks.projectId, projectId))
      .groupBy(tasks.status);

    const tasksByPriority = await db
      .select({
        priority: tasks.priority,
        count: count(),
      })
      .from(tasks)
      .where(eq(tasks.projectId, projectId))
      .groupBy(tasks.priority);

    return {
      totalTasks: totalTasks.count,
      completedTasks: completedTasks.count,
      tasksByStatus: tasksByStatus.map(t => ({ status: t.status, count: t.count })),
      tasksByPriority: tasksByPriority.map(t => ({ priority: t.priority, count: t.count })),
    };
  }

  async getUserTaskStats(userId: string): Promise<{
    totalTasks: number;
    completedTasks: number;
    overdueTasks: number;
  }> {
    const [totalTasks] = await db
      .select({ count: count() })
      .from(tasks)
      .where(eq(tasks.assigneeId, userId));

    const [completedTasks] = await db
      .select({ count: count() })
      .from(tasks)
      .where(
        and(
          eq(tasks.assigneeId, userId),
          eq(tasks.status, 'done')
        )
      );

    const [overdueTasks] = await db
      .select({ count: count() })
      .from(tasks)
      .where(
        and(
          eq(tasks.assigneeId, userId),
          sql`${tasks.dueDate} < NOW()`,
          sql`${tasks.status} != 'done'`
        )
      );

    return {
      totalTasks: totalTasks.count,
      completedTasks: completedTasks.count,
      overdueTasks: overdueTasks.count,
    };
  }
}

export const storage = new DatabaseStorage();
