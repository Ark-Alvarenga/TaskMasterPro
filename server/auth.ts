import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { Request, Response, NextFunction } from 'express';
import { storage } from './storage';
import { User } from '@shared/schema';

const JWT_SECRET = process.env.SESSION_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN = '7d';

export interface AuthRequest extends Request {
  user?: User;
}

export class AuthService {
  static async hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(password, saltRounds);
  }

  static async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  static generateToken(userId: string): string {
    return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  }

  static verifyToken(token: string): { userId: string } | null {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
      return decoded;
    } catch (error) {
      return null;
    }
  }
}

export const authenticateToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  const decoded = AuthService.verifyToken(token);
  if (!decoded) {
    return res.status(403).json({ message: 'Invalid or expired token' });
  }

  try {
    const user = await storage.getUser(decoded.userId);
    if (!user) {
      return res.status(403).json({ message: 'User not found' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const requireProjectAccess = (requiredRole?: 'admin' | 'member' | 'viewer') => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { projectId } = req.params;
    const userId = req.user?.id;

    if (!userId || !projectId) {
      return res.status(400).json({ message: 'Missing user or project ID' });
    }

    try {
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }

      // Check if user is project owner
      if (project.ownerId === userId) {
        next();
        return;
      }

      // Check if user is project member
      const member = project.members.find(m => m.userId === userId);
      if (!member) {
        return res.status(403).json({ message: 'Access denied' });
      }

      // Check role requirement if specified
      if (requiredRole) {
        const roleHierarchy = { 'viewer': 0, 'member': 1, 'admin': 2 };
        const userRole = roleHierarchy[member.role];
        const requiredRoleLevel = roleHierarchy[requiredRole];

        if (userRole < requiredRoleLevel) {
          return res.status(403).json({ message: 'Insufficient permissions' });
        }
      }

      next();
    } catch (error) {
      console.error('Error checking project access:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  };
};
