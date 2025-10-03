import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useWebSocket } from '@/hooks/use-websocket';
import { useAuth } from '@/hooks/use-auth';
import { apiRequest } from '@/lib/queryClient';
import { Message } from '@/types';
import { 
  MessageCircle, 
  Send, 
  X, 
  Users,
  Smile
} from 'lucide-react';

interface ChatPanelProps {
  projectId: string;
  onClose: () => void;
}

const getInitials = (name: string) => {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
};

const formatMessageTime = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInHours = Math.abs(now.getTime() - date.getTime()) / (1000 * 60 * 60);

  if (diffInHours < 24) {
    return date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  } else {
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }
};

export const ChatPanel: React.FC<ChatPanelProps> = ({ projectId, onClose }) => {
  const [newMessage, setNewMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { sendMessage, isConnected } = useWebSocket(projectId);

  // Fetch messages
  const { data: messages = [], isLoading } = useQuery<Message[]>({
    queryKey: ['/api/projects', projectId, 'messages'],
    enabled: !!projectId,
    refetchInterval: isConnected ? false : 5000, // Poll if not connected
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      if (isConnected) {
        // Use WebSocket for real-time delivery
        sendMessage(content);
        return { success: true };
      } else {
        // Fallback to HTTP API
        const response = await apiRequest('POST', `/api/projects/${projectId}/messages`, {
          content,
        });
        return response.json();
      }
    },
    onSuccess: () => {
      if (!isConnected) {
        // Only invalidate if using HTTP fallback
        queryClient.invalidateQueries({ 
          queryKey: ['/api/projects', projectId, 'messages'] 
        });
      }
      setNewMessage('');
      setIsTyping(false);
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Failed to send message",
        description: error.message,
      });
    },
  });

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    
    const content = newMessage.trim();
    if (!content || sendMessageMutation.isPending) {
      return;
    }

    sendMessageMutation.mutate(content);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    
    // Simple typing indicator logic
    if (!isTyping) {
      setIsTyping(true);
      setTimeout(() => setIsTyping(false), 2000);
    }
  };

  const groupedMessages = React.useMemo(() => {
    const grouped: { date: string; messages: Message[] }[] = [];
    let currentDate = '';
    
    messages.forEach(message => {
      const messageDate = new Date(message.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      
      if (messageDate !== currentDate) {
        currentDate = messageDate;
        grouped.push({ date: messageDate, messages: [message] });
      } else {
        grouped[grouped.length - 1].messages.push(message);
      }
    });
    
    return grouped;
  }, [messages]);

  return (
    <Card className="h-full flex flex-col" data-testid="chat-panel">
      {/* Header */}
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <MessageCircle className="h-5 w-5" />
            <span>Team Chat</span>
            {!isConnected && (
              <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
            )}
          </CardTitle>
          
          <div className="flex items-center space-x-2">
            {isConnected && (
              <div className="flex items-center space-x-1 text-xs text-green-600">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span>Live</span>
              </div>
            )}
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onClose}
              data-testid="button-close-chat"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Real-time collaboration with your team
        </p>
      </CardHeader>

      <Separator />

      {/* Messages */}
      <CardContent className="flex-1 flex flex-col p-0">
        <ScrollArea className="flex-1 px-4">
          {isLoading ? (
            <div className="space-y-4 py-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex space-x-3">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <MessageCircle className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground text-center">
                No messages yet.<br />
                Start the conversation!
              </p>
            </div>
          ) : (
            <div className="py-4 space-y-6">
              {groupedMessages.map((group) => (
                <div key={group.date}>
                  {/* Date separator */}
                  <div className="flex items-center my-4">
                    <Separator className="flex-1" />
                    <span className="px-3 text-xs text-muted-foreground bg-background">
                      {group.date}
                    </span>
                    <Separator className="flex-1" />
                  </div>

                  {/* Messages for this date */}
                  <div className="space-y-4">
                    {group.messages.map((message) => {
                      const isOwnMessage = message.user.id === user?.id;
                      
                      return (
                        <div 
                          key={message.id} 
                          className={`flex space-x-3 ${isOwnMessage ? 'justify-end' : ''}`}
                          data-testid={`message-${message.id}`}
                        >
                          {!isOwnMessage && (
                            <Avatar className="h-8 w-8 flex-shrink-0">
                              <AvatarImage src={message.user.avatar} />
                              <AvatarFallback className="text-xs">
                                {getInitials(message.user.name)}
                              </AvatarFallback>
                            </Avatar>
                          )}
                          
                          <div className={`flex-1 max-w-[80%] ${isOwnMessage ? 'items-end' : ''}`}>
                            {!isOwnMessage && (
                              <div className="flex items-baseline space-x-2 mb-1">
                                <span className="text-sm font-medium text-foreground">
                                  {message.user.name}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {formatMessageTime(message.createdAt)}
                                </span>
                              </div>
                            )}
                            
                            <div className={`inline-block p-3 rounded-lg max-w-full ${
                              isOwnMessage 
                                ? 'bg-primary text-primary-foreground ml-auto' 
                                : 'bg-muted text-foreground'
                            }`}>
                              <p className="text-sm whitespace-pre-wrap break-words">
                                {message.content}
                              </p>
                              {isOwnMessage && (
                                <p className="text-xs opacity-70 mt-1">
                                  {formatMessageTime(message.createdAt)}
                                </p>
                              )}
                            </div>
                          </div>
                          
                          {isOwnMessage && (
                            <Avatar className="h-8 w-8 flex-shrink-0">
                              <AvatarImage src={message.user.avatar} />
                              <AvatarFallback className="text-xs">
                                {getInitials(message.user.name)}
                              </AvatarFallback>
                            </Avatar>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        <Separator />

        {/* Message Input */}
        <div className="p-4">
          {isTyping && (
            <div className="flex items-center space-x-2 mb-2 text-xs text-muted-foreground">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
              <span>Someone is typing...</span>
            </div>
          )}
          
          <form onSubmit={handleSendMessage} className="flex space-x-2">
            <Input
              ref={inputRef}
              value={newMessage}
              onChange={handleInputChange}
              placeholder={isConnected ? "Type a message..." : "Connecting..."}
              disabled={sendMessageMutation.isPending || !isConnected}
              className="flex-1"
              maxLength={500}
              data-testid="input-message"
            />
            <Button 
              type="submit" 
              size="icon"
              disabled={!newMessage.trim() || sendMessageMutation.isPending || !isConnected}
              data-testid="button-send-message"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
          
          <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
            <div className="flex items-center space-x-2">
              {isConnected ? (
                <>
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Connected</span>
                </>
              ) : (
                <>
                  <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></div>
                  <span>Connecting...</span>
                </>
              )}
            </div>
            <span>{newMessage.length}/500</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
