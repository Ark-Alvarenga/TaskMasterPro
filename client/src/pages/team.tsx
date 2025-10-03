import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Sidebar } from '@/components/layout/sidebar';
import { Header } from '@/components/layout/header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useWebSocket } from '@/hooks/use-websocket';
import { apiRequest } from '@/lib/queryClient';
import { Project, ProjectMember } from '@/types';
import { 
  Users, 
  UserPlus, 
  Mail, 
  Crown,
  Shield,
  Eye,
  MoreVertical,
  Settings
} from 'lucide-react';

export default function Team() {
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'member' | 'viewer'>('member');
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isConnected } = useWebSocket();

  // Fetch projects
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
  });

  // Set default project
  React.useEffect(() => {
    if (projects.length > 0 && !selectedProject) {
      setSelectedProject(projects[0].id);
    }
  }, [projects, selectedProject]);

  // Fetch project members
  const { data: project, isLoading: membersLoading } = useQuery<Project>({
    queryKey: ['/api/projects', selectedProject],
    enabled: !!selectedProject,
  });

  // Invite member mutation
  const inviteMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/projects/${selectedProject}/members`, {
        email: inviteEmail,
        role: inviteRole,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', selectedProject] });
      setInviteEmail('');
      setInviteRole('member');
      setShowInviteDialog(false);
      toast({
        title: "Invitation sent!",
        description: `Invited ${inviteEmail} to join the project`,
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Failed to send invitation",
        description: error.message,
      });
    },
  });

  // Remove member mutation
  const removeMemberMutation = useMutation({
    mutationFn: async (userId: string) => {
      await apiRequest('DELETE', `/api/projects/${selectedProject}/members/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', selectedProject] });
      toast({
        title: "Member removed",
        description: "Team member has been removed from the project",
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Failed to remove member",
        description: error.message,
      });
    },
  });

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin':
        return <Crown className="h-4 w-4 text-yellow-500" />;
      case 'member':
        return <Shield className="h-4 w-4 text-blue-500" />;
      case 'viewer':
        return <Eye className="h-4 w-4 text-green-500" />;
      default:
        return <Shield className="h-4 w-4 text-gray-500" />;
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'admin':
        return 'default';
      case 'member':
        return 'secondary';
      case 'viewer':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const selectedProjectData = projects.find(p => p.id === selectedProject);
  const allMembers = project ? [
    // Owner as admin
    {
      id: 'owner',
      userId: project.ownerId,
      role: 'admin' as const,
      user: project.owner!,
      joinedAt: project.createdAt,
    },
    ...(project.members || [])
  ] : [];

  return (
    <div className="flex h-screen overflow-hidden bg-background" data-testid="team-page">
      <Sidebar onlineUsers={isConnected ? 1 : 0} />
      
      <main className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Team Management"
          showNewTaskButton={false}
          onlineUsers={isConnected ? 1 : 0}
        />
        
        <div className="flex-1 overflow-auto p-6">
          {/* Header */}
          <div className="mb-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-2">Team Management</h2>
                <p className="text-muted-foreground">Manage team members, roles, and collaboration</p>
              </div>
              
              <div className="flex items-center space-x-4">
                <Select value={selectedProject} onValueChange={setSelectedProject}>
                  <SelectTrigger className="w-64" data-testid="select-project">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
                  <DialogTrigger asChild>
                    <Button data-testid="button-invite-member">
                      <UserPlus className="h-4 w-4 mr-2" />
                      Invite Member
                    </Button>
                  </DialogTrigger>
                  <DialogContent data-testid="dialog-invite-member">
                    <DialogHeader>
                      <DialogTitle>Invite Team Member</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="email">Email Address</Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="colleague@example.com"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          data-testid="input-invite-email"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="role">Role</Label>
                        <Select value={inviteRole} onValueChange={(value) => setInviteRole(value as any)}>
                          <SelectTrigger data-testid="select-invite-role">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="viewer">
                              <div className="flex items-center space-x-2">
                                <Eye className="h-4 w-4" />
                                <span>Viewer - Can view tasks</span>
                              </div>
                            </SelectItem>
                            <SelectItem value="member">
                              <div className="flex items-center space-x-2">
                                <Shield className="h-4 w-4" />
                                <span>Member - Can create and edit tasks</span>
                              </div>
                            </SelectItem>
                            <SelectItem value="admin">
                              <div className="flex items-center space-x-2">
                                <Crown className="h-4 w-4" />
                                <span>Admin - Full access</span>
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="flex justify-end space-x-2">
                        <Button 
                          variant="outline" 
                          onClick={() => setShowInviteDialog(false)}
                          data-testid="button-cancel-invite"
                        >
                          Cancel
                        </Button>
                        <Button 
                          onClick={() => inviteMutation.mutate()}
                          disabled={!inviteEmail || inviteMutation.isPending}
                          data-testid="button-send-invite"
                        >
                          {inviteMutation.isPending ? 'Sending...' : 'Send Invitation'}
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </div>

          {!selectedProjectData ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Select a project to manage team members</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Team Members List */}
              <div className="lg:col-span-3">
                <Card data-testid="members-list">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Users className="h-5 w-5" />
                        <span>Team Members ({allMembers.length})</span>
                      </div>
                      {isConnected && (
                        <Badge variant="secondary">
                          <div className="w-2 h-2 bg-green-500 rounded-full mr-1 animate-pulse"></div>
                          Live
                        </Badge>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {membersLoading ? (
                      <div className="space-y-4">
                        {[...Array(3)].map((_, i) => (
                          <div key={i} className="flex items-center justify-between p-4 bg-muted rounded-lg">
                            <div className="flex items-center space-x-4">
                              <Skeleton className="h-12 w-12 rounded-full" />
                              <div className="space-y-2">
                                <Skeleton className="h-4 w-48" />
                                <Skeleton className="h-3 w-32" />
                              </div>
                            </div>
                            <Skeleton className="h-6 w-16" />
                          </div>
                        ))}
                      </div>
                    ) : allMembers.length === 0 ? (
                      <div className="text-center py-8">
                        <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <p className="text-muted-foreground mb-4">No team members yet</p>
                        <Button onClick={() => setShowInviteDialog(true)}>
                          <UserPlus className="h-4 w-4 mr-2" />
                          Invite Your First Member
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {allMembers.map((member) => (
                          <div 
                            key={member.id} 
                            className="flex items-center justify-between p-4 bg-muted rounded-lg hover:bg-muted/80 transition-colors"
                            data-testid={`member-${member.user.id}`}
                          >
                            <div className="flex items-center space-x-4">
                              <Avatar className="h-12 w-12">
                                <AvatarImage src={member.user.avatar} />
                                <AvatarFallback>
                                  {getInitials(member.user.name)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <div className="flex items-center space-x-2">
                                  <h4 className="font-medium text-foreground">
                                    {member.user.name}
                                  </h4>
                                  {member.id === 'owner' && (
                                    <Crown className="h-4 w-4 text-yellow-500" />
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground">
                                  {member.user.email}
                                </p>
                              </div>
                            </div>
                            
                            <div className="flex items-center space-x-3">
                              <Badge 
                                variant={getRoleBadgeVariant(member.role)}
                                className="flex items-center space-x-1"
                              >
                                {getRoleIcon(member.role)}
                                <span className="capitalize">{member.role}</span>
                              </Badge>
                              
                              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                                <span>Online</span>
                              </div>
                              
                              {member.id !== 'owner' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeMemberMutation.mutate(member.userId)}
                                  disabled={removeMemberMutation.isPending}
                                  data-testid={`button-remove-${member.user.id}`}
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Project Info & Settings */}
              <div className="space-y-6">
                {/* Project Overview */}
                <Card data-testid="project-overview">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Settings className="h-5 w-5" />
                      <span>Project Info</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-medium text-foreground mb-1">
                          {selectedProjectData.name}
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          {selectedProjectData.description || 'No description'}
                        </p>
                      </div>
                      
                      <div className="text-sm text-muted-foreground">
                        <p>Created: {new Date(selectedProjectData.createdAt).toLocaleDateString()}</p>
                        <p>Members: {allMembers.length}</p>
                        <p>Tasks: {selectedProjectData.tasks?.length || 0}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Role Permissions */}
                <Card data-testid="role-permissions">
                  <CardHeader>
                    <CardTitle>Role Permissions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4 text-sm">
                      <div className="flex items-start space-x-2">
                        <Crown className="h-4 w-4 text-yellow-500 mt-0.5" />
                        <div>
                          <p className="font-medium">Admin</p>
                          <p className="text-muted-foreground">Full project access, manage members</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start space-x-2">
                        <Shield className="h-4 w-4 text-blue-500 mt-0.5" />
                        <div>
                          <p className="font-medium">Member</p>
                          <p className="text-muted-foreground">Create, edit, and comment on tasks</p>
                        </div>
                      </div>
                      
                      <div className="flex items-start space-x-2">
                        <Eye className="h-4 w-4 text-green-500 mt-0.5" />
                        <div>
                          <p className="font-medium">Viewer</p>
                          <p className="text-muted-foreground">View tasks and comments only</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
