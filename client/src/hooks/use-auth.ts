import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { User, AuthResponse } from '../types';
import { AuthStorage, getAuthHeaders } from '../lib/auth';
import { apiRequest } from '../lib/queryClient';
import { useToast } from './use-toast';

export const useAuth = () => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Check authentication status on mount
  useEffect(() => {
    const token = AuthStorage.getToken();
    const user = AuthStorage.getUser();
    
    if (token && user) {
      setIsAuthenticated(true);
    }
    setIsLoading(false);
  }, []);

  // Get current user query
  const { data: user, isLoading: isUserLoading } = useQuery<User>({
    queryKey: ['/api/auth/me'],
    enabled: isAuthenticated,
    retry: false,
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const response = await apiRequest('POST', '/api/auth/login', credentials);
      return response.json() as Promise<AuthResponse>;
    },
    onSuccess: (data) => {
      AuthStorage.setAuth(data);
      setIsAuthenticated(true);
      queryClient.setQueryData(['/api/auth/me'], data.user);
      toast({
        title: "Welcome back!",
        description: `Hello ${data.user.name}`,
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Login failed",
        description: error.message,
      });
    },
  });

  // Register mutation
  const registerMutation = useMutation({
    mutationFn: async (userData: { email: string; name: string; password: string }) => {
      const response = await apiRequest('POST', '/api/auth/register', userData);
      return response.json() as Promise<AuthResponse>;
    },
    onSuccess: (data) => {
      AuthStorage.setAuth(data);
      setIsAuthenticated(true);
      queryClient.setQueryData(['/api/auth/me'], data.user);
      toast({
        title: "Account created!",
        description: `Welcome to Task Manager Pro, ${data.user.name}`,
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Registration failed",
        description: error.message,
      });
    },
  });

  // Logout function
  const logout = () => {
    AuthStorage.clear();
    setIsAuthenticated(false);
    queryClient.clear();
    toast({
      title: "Logged out",
      description: "You have been successfully logged out",
    });
  };

  return {
    isAuthenticated,
    isLoading: isLoading || isUserLoading,
    user: user || AuthStorage.getUser(),
    login: loginMutation.mutate,
    register: registerMutation.mutate,
    logout,
    isLoginLoading: loginMutation.isPending,
    isRegisterLoading: registerMutation.isPending,
  };
};
