import type { Express } from "express";
import { createServer, type Server } from "http";
import { z } from "zod";
import { storage } from "./storage";
import { AuthService, authenticateToken, requireProjectAccess, AuthRequest } from "./auth";
import { loginSchema, registerSchema, insertProjectSchema, insertTaskSchema, insertTaskCommentSchema } from "@shared/schema";
import { initializeWebSocket } from "./websocket";

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Initialize WebSocket server
  initializeWebSocket(httpServer);

  // Auth routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, name, password } = registerSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(409).json({ message: "User already exists" });
      }

      // Hash password and create user
      const hashedPassword = await AuthService.hashPassword(password);
      const user = await storage.createUser({
        email,
        name,
        password: hashedPassword,
      });

      // Generate token
      const token = AuthService.generateToken(user.id);

      // Return user data without password
      const { password: _, ...userWithoutPassword } = user;
      res.status(201).json({
        user: userWithoutPassword,
        token,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Registration error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = loginSchema.parse(req.body);
      
      // Find user by email
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Verify password
      const isValidPassword = await AuthService.verifyPassword(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Generate token
      const token = AuthService.generateToken(user.id);

      // Return user data without password
      const { password: _, ...userWithoutPassword } = user;
      res.json({
        user: userWithoutPassword,
        token,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Login error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/auth/me", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { password, ...userWithoutPassword } = req.user!;
      res.json({ user: userWithoutPassword });
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Project routes
  app.get("/api/projects", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const projects = await storage.getProjectsByUserId(req.user!.id);
      res.json(projects);
    } catch (error) {
      console.error("Get projects error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/projects", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const projectData = insertProjectSchema.parse({
        ...req.body,
        ownerId: req.user!.id,
      });

      const project = await storage.createProject(projectData);
      
      // Log activity
      await storage.logActivity({
        projectId: project.id,
        userId: req.user!.id,
        action: "created_project",
        entityType: "project",
        entityId: project.id,
        metadata: { name: project.name },
      });

      res.status(201).json(project);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Create project error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/projects/:projectId", authenticateToken, requireProjectAccess(), async (req: AuthRequest, res) => {
    try {
      const { projectId } = req.params;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      res.json(project);
    } catch (error) {
      console.error("Get project error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/projects/:projectId", authenticateToken, requireProjectAccess("admin"), async (req: AuthRequest, res) => {
    try {
      const { projectId } = req.params;
      const updates = insertProjectSchema.partial().parse(req.body);

      const project = await storage.updateProject(projectId, updates);
      
      // Log activity
      await storage.logActivity({
        projectId,
        userId: req.user!.id,
        action: "updated_project",
        entityType: "project",
        entityId: projectId,
        metadata: updates,
      });

      res.json(project);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Update project error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/projects/:projectId", authenticateToken, requireProjectAccess("admin"), async (req: AuthRequest, res) => {
    try {
      const { projectId } = req.params;
      await storage.deleteProject(projectId);
      res.status(204).send();
    } catch (error) {
      console.error("Delete project error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Project member routes
  app.post("/api/projects/:projectId/members", authenticateToken, requireProjectAccess("admin"), async (req: AuthRequest, res) => {
    try {
      const { projectId } = req.params;
      const { email, role = 'member' } = req.body;

      // Find user by email
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Add member to project
      const member = await storage.addProjectMember({
        projectId,
        userId: user.id,
        role,
      });

      // Log activity
      await storage.logActivity({
        projectId,
        userId: req.user!.id,
        action: "added_member",
        entityType: "project",
        entityId: projectId,
        metadata: { memberEmail: email, role },
      });

      res.status(201).json(member);
    } catch (error) {
      console.error("Add project member error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/projects/:projectId/members/:userId", authenticateToken, requireProjectAccess("admin"), async (req: AuthRequest, res) => {
    try {
      const { projectId, userId } = req.params;
      await storage.removeProjectMember(projectId, userId);

      // Log activity
      await storage.logActivity({
        projectId,
        userId: req.user!.id,
        action: "removed_member",
        entityType: "project",
        entityId: projectId,
        metadata: { removedUserId: userId },
      });

      res.status(204).send();
    } catch (error) {
      console.error("Remove project member error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Task routes
  app.get("/api/projects/:projectId/tasks", authenticateToken, requireProjectAccess(), async (req: AuthRequest, res) => {
    try {
      const { projectId } = req.params;
      const tasks = await storage.getTasksByProjectId(projectId);
      res.json(tasks);
    } catch (error) {
      console.error("Get tasks error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/projects/:projectId/tasks", authenticateToken, requireProjectAccess("member"), async (req: AuthRequest, res) => {
    try {
      const { projectId } = req.params;
      const taskData = insertTaskSchema.parse({
        ...req.body,
        projectId,
        createdById: req.user!.id,
      });

      const task = await storage.createTask(taskData);
      
      // Log activity
      await storage.logActivity({
        projectId,
        userId: req.user!.id,
        action: "created_task",
        entityType: "task",
        entityId: task.id,
        metadata: { title: task.title },
      });

      res.status(201).json(task);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Create task error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/tasks/:taskId", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { taskId } = req.params;
      const task = await storage.getTask(taskId);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      // Check if user has access to the project
      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const hasAccess = project.ownerId === req.user!.id || 
        project.members.some(m => m.userId === req.user!.id);

      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      res.json(task);
    } catch (error) {
      console.error("Get task error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.put("/api/tasks/:taskId", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { taskId } = req.params;
      const task = await storage.getTask(taskId);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      // Check project access
      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const hasAccess = project.ownerId === req.user!.id || 
        project.members.some(m => m.userId === req.user!.id);

      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      const updates = insertTaskSchema.partial().parse(req.body);
      const updatedTask = await storage.updateTask(taskId, updates);
      
      // Log activity
      await storage.logActivity({
        projectId: task.projectId,
        userId: req.user!.id,
        action: "updated_task",
        entityType: "task",
        entityId: taskId,
        metadata: updates,
      });

      res.json(updatedTask);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Update task error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/tasks/:taskId", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { taskId } = req.params;
      const task = await storage.getTask(taskId);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      // Check project access
      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const hasAccess = project.ownerId === req.user!.id || 
        project.members.some(m => m.userId === req.user!.id);

      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      await storage.deleteTask(taskId);
      
      // Log activity
      await storage.logActivity({
        projectId: task.projectId,
        userId: req.user!.id,
        action: "deleted_task",
        entityType: "task",
        entityId: taskId,
        metadata: { title: task.title },
      });

      res.status(204).send();
    } catch (error) {
      console.error("Delete task error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Task position/status update (for drag and drop)
  app.put("/api/tasks/:taskId/position", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { taskId } = req.params;
      const { position, status } = req.body;

      if (typeof position !== 'number' || !['todo', 'in_progress', 'done'].includes(status)) {
        return res.status(400).json({ message: "Invalid position or status" });
      }

      const task = await storage.getTask(taskId);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      // Check project access
      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const hasAccess = project.ownerId === req.user!.id || 
        project.members.some(m => m.userId === req.user!.id);

      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      const updatedTask = await storage.updateTaskPosition(taskId, position, status);
      
      // Log activity
      await storage.logActivity({
        projectId: task.projectId,
        userId: req.user!.id,
        action: "moved_task",
        entityType: "task",
        entityId: taskId,
        metadata: { status, position },
      });

      res.json(updatedTask);
    } catch (error) {
      console.error("Update task position error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Task comments
  app.get("/api/tasks/:taskId/comments", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { taskId } = req.params;
      const task = await storage.getTask(taskId);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      // Check project access
      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const hasAccess = project.ownerId === req.user!.id || 
        project.members.some(m => m.userId === req.user!.id);

      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      const comments = await storage.getTaskComments(taskId);
      res.json(comments);
    } catch (error) {
      console.error("Get task comments error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/tasks/:taskId/comments", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const { taskId } = req.params;
      const task = await storage.getTask(taskId);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      // Check project access
      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const hasAccess = project.ownerId === req.user!.id || 
        project.members.some(m => m.userId === req.user!.id);

      if (!hasAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      const commentData = insertTaskCommentSchema.parse({
        ...req.body,
        taskId,
        userId: req.user!.id,
      });

      const comment = await storage.addTaskComment(commentData);
      
      // Log activity
      await storage.logActivity({
        projectId: task.projectId,
        userId: req.user!.id,
        action: "commented_task",
        entityType: "task",
        entityId: taskId,
        metadata: { content: comment.content },
      });

      res.status(201).json(comment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Add task comment error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Messages
  app.get("/api/projects/:projectId/messages", authenticateToken, requireProjectAccess(), async (req: AuthRequest, res) => {
    try {
      const { projectId } = req.params;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const messages = await storage.getProjectMessages(projectId, limit);
      res.json(messages);
    } catch (error) {
      console.error("Get messages error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Activity logs
  app.get("/api/projects/:projectId/activity", authenticateToken, requireProjectAccess(), async (req: AuthRequest, res) => {
    try {
      const { projectId } = req.params;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const activity = await storage.getProjectActivity(projectId, limit);
      res.json(activity);
    } catch (error) {
      console.error("Get activity error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Analytics
  app.get("/api/projects/:projectId/analytics", authenticateToken, requireProjectAccess(), async (req: AuthRequest, res) => {
    try {
      const { projectId } = req.params;
      const analytics = await storage.getProjectAnalytics(projectId);
      res.json(analytics);
    } catch (error) {
      console.error("Get analytics error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/users/me/stats", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const stats = await storage.getUserTaskStats(req.user!.id);
      res.json(stats);
    } catch (error) {
      console.error("Get user stats error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  return httpServer;
}
