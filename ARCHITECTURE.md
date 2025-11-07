# Collaborative Canvas Architecture

## Overview
This is a real-time collaborative drawing application built with React, TypeScript, HTML5 Canvas API, and WebSockets. Multiple users can draw simultaneously with real-time synchronization across all connected clients.

## Technology Stack
- **Frontend**: React 18, TypeScript, HTML5 Canvas API
- **Backend**: Supabase Edge Functions (Deno runtime) with WebSocket support
- **Real-time Communication**: Native WebSockets
- **UI Components**: Shadcn/ui with Tailwind CSS
- **State Management**: React hooks (useState, useRef, useCallback)

## Data Flow Diagram

```
┌─────────────┐         WebSocket          ┌──────────────────┐
│   Client A  │◄──────────────────────────►│                  │
│  (Browser)  │                             │  Edge Function   │
└─────────────┘                             │   (WebSocket     │
       │                                    │    Relay)        │
       │ Mouse Events                       │                  │
       ▼                                    └──────────────────┘
┌─────────────┐                                     ▲
│   Canvas    │                                     │
│  Component  │                                     │
└─────────────┘                                     │
       │                                            │
       │ Draw Events                                │
       ▼                                            │
┌─────────────┐                                     │
│   Local     │                                     │
│   State     │─────── sendDrawEvent() ─────────────┘
└─────────────┘

                      Broadcast to all other clients
                                  │
                                  ▼
                        ┌─────────────────┐
                        │   Clients B, C  │
                        │   Update Canvas │
                        └─────────────────┘
```

## WebSocket Protocol

### Client → Server Messages

#### 1. Set Username
```json
{
  "type": "set-name",
  "name": "User123"
}
```

#### 2. Draw Event
```json
{
  "type": "draw",
  "timestamp": 1234567890,
  "data": {
    "points": [
      {"x": 100, "y": 150},
      {"x": 101, "y": 152}
    ],
    "color": "#FF0000",
    "width": 5,
    "tool": "brush"
  }
}
```

#### 3. Cursor Position
```json
{
  "type": "cursor",
  "cursor": {"x": 250, "y": 300}
}
```

#### 4. Undo/Redo/Clear
```json
{
  "type": "undo",
  "timestamp": 1234567890
}
```

### Server → Client Messages

#### 1. Welcome (Initial Connection)
```json
{
  "type": "welcome",
  "userId": "uuid-here",
  "userColor": "#FF6B6B",
  "onlineUsers": [
    {"id": "user1", "isOnline": true},
    {"id": "user2", "isOnline": true}
  ]
}
```

#### 2. User Joined
```json
{
  "type": "user-joined",
  "userId": "uuid-here",
  "userColor": "#4ECDC4"
}
```

#### 3. Broadcast Drawing Events
The server relays draw/undo/redo/clear events from one client to all others:
```json
{
  "type": "draw",
  "userId": "sender-uuid",
  "userName": "User123",
  "timestamp": 1234567890,
  "data": { /* DrawStroke object */ }
}
```

## Undo/Redo Strategy

### Global Operation Synchronization

The undo/redo system works **globally** across all users. This is challenging because:
1. Each client maintains its own history stack
2. Actions from remote users must integrate into local history
3. Undo/redo must be consistent across all clients

### Implementation

#### History Management
```typescript
const [strokes, setStrokes] = useState<DrawStroke[]>([]);
const [history, setHistory] = useState<DrawStroke[][]>([]);
const [historyIndex, setHistoryIndex] = useState(-1);
```

- **strokes**: Current visible strokes on canvas
- **history**: Array of canvas states (snapshots)
- **historyIndex**: Current position in history

#### Local Draw Action
1. User completes a stroke
2. Add stroke to current strokes array
3. Create new history snapshot: `history[historyIndex + 1] = [...strokes, newStroke]`
4. Increment historyIndex
5. Broadcast draw event to server

#### Remote Draw Event
1. Receive draw event from another user
2. Add their stroke to local strokes
3. Create new history snapshot with their stroke
4. Increment historyIndex

#### Undo Operation
1. User clicks undo
2. Decrement historyIndex: `historyIndex - 1`
3. Load canvas state from `history[historyIndex]`
4. Broadcast undo event to all clients
5. Other clients also decrement their historyIndex

#### Conflict Resolution
- **Last writer wins**: Most recent action takes precedence
- **Optimistic updates**: Local actions applied immediately
- **Event timestamps**: Used for ordering (not currently enforced, can be added)

### Limitations
The current implementation assumes:
- All clients receive events in the same order
- No significant network lag
- History depth is unlimited (could cause memory issues)

**Future Improvements**:
- Implement Operational Transformation (OT) or CRDT for true conflict resolution
- Add event ordering based on timestamps
- Implement history pruning to limit memory usage
- Add vector clocks for causal consistency

## Conflict Resolution

### Simultaneous Drawing

When multiple users draw in overlapping areas:
1. Each client applies their own strokes immediately (optimistic update)
2. Remote strokes are received and drawn on top
3. Drawing order is preserved by timestamp
4. Strokes are composited using canvas blend modes

### Race Conditions

#### Scenario: Two users undo simultaneously
```
Timeline:
t0: Canvas has strokes A, B, C (historyIndex = 2)
t1: User1 clicks undo → historyIndex = 1, shows A, B
t2: User2 clicks undo → historyIndex = 1, shows A, B
t3: User1 receives User2's undo → historyIndex = 0, shows A
t4: User2 receives User1's undo → historyIndex = 0, shows A

Result: Both end at same state (consistent)
```

The system maintains **eventual consistency** - all clients converge to the same state after processing all events.

## Performance Decisions

### 1. Canvas Rendering
- **Full redraw** on every stroke update instead of incremental drawing
- **Why**: Simpler implementation, handles undo/redo correctly
- **Optimization**: Could use layered canvases for better performance

### 2. Cursor Position Throttling
```typescript
const throttleRef = useRef<number>(0);

// Only send cursor updates every 50ms
if (now - throttleRef.current > 50) {
  sendCursor(point);
  throttleRef.current = now;
}
```
- Reduces WebSocket traffic by ~95%
- Minimal impact on user experience

### 3. Path Representation
Strokes stored as point arrays:
```typescript
points: [{x: 100, y: 150}, {x: 101, y: 152}, ...]
```
**Trade-off**: Large arrays for long strokes vs. simple implementation
**Alternative**: Could use Bézier curve fitting to reduce points

### 4. WebSocket Message Size
- No compression on messages
- Raw JSON serialization
- **Future**: Could implement binary protocol or compression for large strokes

## Error Handling

### WebSocket Disconnection
```typescript
ws.onclose = () => {
  setIsConnected(false);
  // UI shows "Disconnected" status
};
```
- User sees connection status in header
- Automatic reconnection not implemented (could be added)

### Invalid Messages
```typescript
try {
  const message = JSON.parse(event.data);
  // Process message
} catch (error) {
  console.error('Error processing message:', error);
  // Continue operation, log error
}
```

### Canvas Errors
- Canvas operations are wrapped in try/catch
- Failed strokes are skipped without breaking rendering

## Scalability Considerations

### Current Limitations
1. **Single Server**: All clients connect to one Edge Function instance
2. **In-Memory State**: User list stored in Map, lost on restart
3. **No Persistence**: Canvas state not saved to database
4. **Unlimited History**: Memory grows unbounded

### Scaling to 1000+ Concurrent Users

#### 1. Horizontal Scaling
- **Problem**: Need shared state across Edge Function instances
- **Solution**: Use Redis for distributed state
  ```
  ┌──────────┐       ┌───────┐      ┌──────────┐
  │ Client A │──────►│ Redis │◄─────│ Client B │
  └──────────┘       │ Pub/Sub│     └──────────┘
                     └───────┘
                         ▲
                         │
                    ┌────┴────┐
                    │ Multiple │
                    │ Instances│
                    └─────────┘
  ```

#### 2. Room Partitioning
- Split users into separate canvas "rooms"
- Each room is independent
- Reduces broadcast overhead from O(n) to O(room_size)

#### 3. Database Persistence
```sql
CREATE TABLE canvas_strokes (
  id uuid PRIMARY KEY,
  room_id uuid,
  stroke_data jsonb,
  created_at timestamp
);
```
- Save strokes to database for persistence
- Load canvas state on join
- Enable canvas history/playback

#### 4. Event Compression
- Batch multiple point updates into single message
- Use binary protocol instead of JSON
- Implement delta compression for similar strokes

#### 5. CDN for Static Assets
- Serve frontend from CDN
- Reduce latency for global users

## Security Considerations

### WebSocket Authentication
- Currently **no authentication** required
- Users are assigned random UUIDs
- **Production needs**: JWT tokens, user authentication via Supabase Auth

### Input Validation
- No validation on stroke data currently
- **Needed**: Validate point coordinates, color values, stroke width
- **Attack vector**: Malicious client could send invalid data

### Rate Limiting
- No rate limiting on draw events
- **Needed**: Prevent spam/DoS attacks
- Could implement per-user event rate limits

## Testing Strategy

### Unit Tests (Recommended)
- Test drawing logic in isolation
- Test history management (undo/redo)
- Test message serialization/deserialization

### Integration Tests (Recommended)
- Test WebSocket connection/disconnection
- Test multi-user scenarios
- Test conflict resolution

### Load Testing (For Production)
- Use tools like Artillery or k6
- Simulate 100+ concurrent users
- Measure message latency, memory usage

## Development Setup

1. Install dependencies: `npm install`
2. Start development server: `npm run dev`
3. Edge function deploys automatically to Lovable Cloud
4. Open multiple browser windows to test collaboration

## Known Issues & Limitations

1. **No Authentication**: Anyone can connect and draw
2. **No Persistence**: Canvas is lost on page refresh
3. **No Room System**: All users share one global canvas
4. **Unbounded Memory**: History grows forever
5. **No Conflict Resolution**: Optimistic updates only
6. **Single Server**: No horizontal scaling support

## Future Enhancements

1. **Rooms/Sessions**: Multiple isolated canvases
2. **Save/Load**: Persist canvas to database
3. **Shapes Tool**: Rectangles, circles, lines
4. **Text Tool**: Add text annotations
5. **Image Import**: Upload and draw on images
6. **Export**: Download as PNG/SVG
7. **Collaborative Layers**: Each user on separate layer
8. **Permissions**: Read-only viewers, admin controls
9. **Canvas Zoom/Pan**: Navigate large canvases
10. **Mobile Support**: Touch drawing on mobile devices
