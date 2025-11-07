import { User } from '@/types/canvas';
import { Users } from 'lucide-react';

interface UserListProps {
  users: Map<string, User>;
  currentUserId: string;
  currentUserColor: string;
}

export const UserList = ({ users, currentUserId, currentUserColor }: UserListProps) => {
  return (
    <div className="flex flex-col gap-4 p-4 bg-card border-l border-border">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5" />
        <span className="font-medium">Online Users</span>
        <span className="text-sm text-muted-foreground">({users.size + 1})</span>
      </div>
      
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 p-2 rounded bg-accent">
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: currentUserColor }}
          />
          <span className="text-sm">You</span>
        </div>
        
        {Array.from(users.values()).map(user => (
          <div
            key={user.id}
            className="flex items-center gap-2 p-2 rounded hover:bg-accent/50"
          >
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: user.color }}
            />
            <span className="text-sm">{user.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
