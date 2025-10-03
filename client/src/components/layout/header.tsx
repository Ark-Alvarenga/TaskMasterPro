import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useTheme } from './theme-provider';
import { 
  Search, 
  Bell, 
  Sun, 
  Moon, 
  Plus 
} from 'lucide-react';

interface HeaderProps {
  title: string;
  onlineUsers?: number;
  onNewTask?: () => void;
  showNewTaskButton?: boolean;
}

export const Header: React.FC<HeaderProps> = ({ 
  title, 
  onlineUsers = 0, 
  onNewTask,
  showNewTaskButton = true 
}) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="bg-card border-b border-border px-6 py-4 flex items-center justify-between" data-testid="header">
      <div className="flex items-center space-x-4">
        <h1 className="text-2xl font-bold text-foreground" data-testid="page-title">
          {title}
        </h1>
        {onlineUsers > 0 && (
          <Badge variant="secondary" data-testid="online-status">
            <div className="w-2 h-2 bg-green-500 rounded-full mr-1 animate-pulse"></div>
            {onlineUsers} Online
          </Badge>
        )}
      </div>

      <div className="flex items-center space-x-4">
        {/* Search */}
        <div className="relative">
          <Input
            type="text"
            placeholder="Search tasks..."
            className="w-64 pl-10 pr-4 py-2"
            data-testid="input-search"
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        </div>

        {/* Notifications */}
        <Button variant="ghost" size="icon" data-testid="button-notifications">
          <div className="relative">
            <Bell className="h-5 w-5" />
            <div className="absolute -top-1 -right-1 w-2 h-2 bg-destructive rounded-full"></div>
          </div>
        </Button>

        {/* Dark Mode Toggle */}
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={toggleTheme}
          data-testid="button-theme-toggle"
        >
          {theme === 'light' ? (
            <Moon className="h-5 w-5" />
          ) : (
            <Sun className="h-5 w-5" />
          )}
        </Button>

        {/* New Task Button */}
        {showNewTaskButton && (
          <Button onClick={onNewTask} data-testid="button-new-task">
            <Plus className="h-4 w-4 mr-2" />
            New Task
          </Button>
        )}
      </div>
    </header>
  );
};
