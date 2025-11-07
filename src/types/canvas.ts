export interface Point {
  x: number;
  y: number;
}

export interface DrawEvent {
  type: 'draw' | 'undo' | 'redo' | 'clear';
  userId: string;
  userName: string;
  timestamp: number;
  data?: DrawStroke;
}

export interface DrawStroke {
  points: Point[];
  color: string;
  width: number;
  tool: 'brush' | 'eraser';
}

export interface User {
  id: string;
  name: string;
  color: string;
  cursor?: Point;
  isOnline: boolean;
}

export interface CanvasState {
  strokes: DrawStroke[];
  history: DrawEvent[];
  users: Map<string, User>;
}
