import { useEffect, useRef, useState } from 'react';
import { DrawEvent, User, Point } from '@/types/canvas';

const WS_URL = 'wss://yypoharjwfrumevglcoy.supabase.co/functions/v1/canvas-relay';

export const useWebSocket = (
  onDrawEvent: (event: DrawEvent) => void,
  onUsersUpdate: (users: Map<string, User>) => void
) => {
  const [isConnected, setIsConnected] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [currentUserColor, setCurrentUserColor] = useState<string>('#000000');
  const wsRef = useRef<WebSocket | null>(null);
  const usersRef = useRef<Map<string, User>>(new Map());

  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
      setIsConnected(true);
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('Received:', message.type);

        switch (message.type) {
          case 'welcome':
            setCurrentUserId(message.userId);
            setCurrentUserColor(message.userColor);
            
            // Initialize users map
            message.onlineUsers?.forEach((user: any) => {
              if (user.id !== message.userId) {
                usersRef.current.set(user.id, {
                  id: user.id,
                  name: `User ${user.id.slice(0, 4)}`,
                  color: '#888888',
                  isOnline: true
                });
              }
            });
            onUsersUpdate(new Map(usersRef.current));
            break;

          case 'user-joined':
            usersRef.current.set(message.userId, {
              id: message.userId,
              name: `User ${message.userId.slice(0, 4)}`,
              color: message.userColor,
              isOnline: true
            });
            onUsersUpdate(new Map(usersRef.current));
            break;

          case 'user-left':
            usersRef.current.delete(message.userId);
            onUsersUpdate(new Map(usersRef.current));
            break;

          case 'user-update':
            const user = usersRef.current.get(message.userId);
            if (user && message.userName) {
              user.name = message.userName;
              onUsersUpdate(new Map(usersRef.current));
            }
            break;

          case 'cursor':
            const cursorUser = usersRef.current.get(message.userId);
            if (cursorUser) {
              cursorUser.cursor = message.cursor;
              onUsersUpdate(new Map(usersRef.current));
            }
            break;

          case 'draw':
          case 'undo':
          case 'redo':
          case 'clear':
            onDrawEvent(message as DrawEvent);
            break;
        }
      } catch (error) {
        console.error('Error processing message:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setIsConnected(false);
    };

    return () => {
      ws.close();
    };
  }, [onDrawEvent, onUsersUpdate]);

  const sendDrawEvent = (event: Omit<DrawEvent, 'userId' | 'userName'>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(event));
    }
  };

  const sendCursor = (cursor: Point) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'cursor',
        cursor
      }));
    }
  };

  const setUserName = (name: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'set-name',
        name
      }));
    }
  };

  return {
    isConnected,
    currentUserId,
    currentUserColor,
    sendDrawEvent,
    sendCursor,
    setUserName
  };
};
