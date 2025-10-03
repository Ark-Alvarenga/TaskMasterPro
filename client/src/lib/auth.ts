import { User, AuthResponse } from '../types';

const TOKEN_KEY = 'task_manager_token';
const USER_KEY = 'task_manager_user';

export class AuthStorage {
  static getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  static setToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
  }

  static removeToken(): void {
    localStorage.removeItem(TOKEN_KEY);
  }

  static getUser(): User | null {
    const userData = localStorage.getItem(USER_KEY);
    return userData ? JSON.parse(userData) : null;
  }

  static setUser(user: User): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  static removeUser(): void {
    localStorage.removeItem(USER_KEY);
  }

  static clear(): void {
    this.removeToken();
    this.removeUser();
  }

  static setAuth(authData: AuthResponse): void {
    this.setToken(authData.token);
    this.setUser(authData.user);
  }
}

export const getAuthHeaders = () => {
  const token = AuthStorage.getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};
