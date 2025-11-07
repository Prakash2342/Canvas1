import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const connectedClients = new Map<string, WebSocket>();
const userColors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2'];

serve(async (req) => {
  const { headers } = req;
  const upgradeHeader = headers.get("upgrade") || "";

  if (upgradeHeader.toLowerCase() !== "websocket") {
    return new Response("Expected WebSocket connection", { status: 400 });
  }

  const { socket, response } = Deno.upgradeWebSocket(req);
  let userId = "";
  let userName = "";

  socket.onopen = () => {
    console.log("Client connected");
    userId = crypto.randomUUID();
    const userColor = userColors[Math.floor(Math.random() * userColors.length)];
    
    connectedClients.set(userId, socket);
    
    // Send welcome message with user info
    socket.send(JSON.stringify({
      type: 'welcome',
      userId,
      userColor,
      onlineUsers: Array.from(connectedClients.keys()).map(id => ({
        id,
        isOnline: true
      }))
    }));

    // Notify all other clients about new user
    broadcast({
      type: 'user-joined',
      userId,
      userColor
    }, userId);
  };

  socket.onmessage = (event) => {
    try {
      const message = JSON.parse(event.data);
      console.log("Received message:", message.type);

      switch (message.type) {
        case 'set-name':
          userName = message.name;
          broadcast({
            type: 'user-update',
            userId,
            userName
          }, userId);
          break;

        case 'draw':
        case 'undo':
        case 'redo':
        case 'clear':
          // Relay drawing events to all other clients
          broadcast({
            ...message,
            userId,
            userName
          }, userId);
          break;

        case 'cursor':
          // Relay cursor position to all other clients
          broadcast({
            type: 'cursor',
            userId,
            cursor: message.cursor
          }, userId);
          break;

        default:
          console.log("Unknown message type:", message.type);
      }
    } catch (error) {
      console.error("Error processing message:", error);
    }
  };

  socket.onclose = () => {
    console.log("Client disconnected:", userId);
    connectedClients.delete(userId);
    
    // Notify remaining clients
    broadcast({
      type: 'user-left',
      userId
    }, userId);
  };

  socket.onerror = (error) => {
    console.error("WebSocket error:", error);
  };

  function broadcast(message: any, excludeUserId?: string) {
    const messageStr = JSON.stringify(message);
    connectedClients.forEach((clientSocket, clientId) => {
      if (clientId !== excludeUserId && clientSocket.readyState === WebSocket.OPEN) {
        clientSocket.send(messageStr);
      }
    });
  }

  return response;
});
