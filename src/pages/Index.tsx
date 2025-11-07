import { useState, useRef, useCallback } from 'react';
import { Canvas } from '@/components/Canvas';
import { Toolbar } from '@/components/Toolbar';
import { UserList } from '@/components/UserList';
import { useWebSocket } from '@/hooks/useWebSocket';
import { DrawStroke, DrawEvent, User, Point } from '@/types/canvas';
import { useToast } from '@/hooks/use-toast';

const Index = () => {
  const { toast } = useToast();
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [color, setColor] = useState('#000000');
  const [width, setWidth] = useState(5);
  const [isDrawing, setIsDrawing] = useState(false);
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<DrawStroke | null>(null);
  const [history, setHistory] = useState<DrawStroke[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [users, setUsers] = useState<Map<string, User>>(new Map());
  const throttleRef = useRef<number>(0);

  const handleDrawEvent = useCallback((event: DrawEvent) => {
    console.log('Handling draw event:', event.type);
    
    switch (event.type) {
      case 'draw':
        if (event.data) {
          setStrokes(prev => [...prev, event.data]);
          setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            const newState = [...strokes, event.data];
            return [...newHistory, newState];
          });
          setHistoryIndex(prev => prev + 1);
        }
        break;
      
      case 'undo':
        setHistoryIndex(prev => Math.max(-1, prev - 1));
        break;
      
      case 'redo':
        setHistoryIndex(prev => Math.min(history.length - 1, prev + 1));
        break;
      
      case 'clear':
        setStrokes([]);
        setHistory([[]]);
        setHistoryIndex(0);
        break;
    }
  }, [strokes, historyIndex, history.length]);

  const handleUsersUpdate = useCallback((updatedUsers: Map<string, User>) => {
    setUsers(updatedUsers);
  }, []);

  const {
    isConnected,
    currentUserId,
    currentUserColor,
    sendDrawEvent,
    sendCursor
  } = useWebSocket(handleDrawEvent, handleUsersUpdate);

  const handleMouseDown = (point: Point) => {
    setIsDrawing(true);
    setCurrentStroke({
      points: [point],
      color: tool === 'eraser' ? '#FFFFFF' : color,
      width,
      tool
    });
  };

  const handleMouseMove = (point: Point) => {
    // Throttle cursor updates
    const now = Date.now();
    if (now - throttleRef.current > 50) {
      sendCursor(point);
      throttleRef.current = now;
    }

    if (!isDrawing || !currentStroke) return;

    setCurrentStroke(prev => {
      if (!prev) return null;
      return {
        ...prev,
        points: [...prev.points, point]
      };
    });
  };

  const handleMouseUp = () => {
    if (!isDrawing || !currentStroke) return;

    setIsDrawing(false);
    
    // Add stroke to local state
    const newStrokes = [...strokes, currentStroke];
    setStrokes(newStrokes);
    
    // Update history
    const newHistory = history.slice(0, historyIndex + 1);
    setHistory([...newHistory, newStrokes]);
    setHistoryIndex(prev => prev + 1);
    
    // Send to server
    sendDrawEvent({
      type: 'draw',
      timestamp: Date.now(),
      data: currentStroke
    });

    setCurrentStroke(null);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setStrokes(history[newIndex] || []);
      sendDrawEvent({ type: 'undo', timestamp: Date.now() });
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setStrokes(history[newIndex] || []);
      sendDrawEvent({ type: 'redo', timestamp: Date.now() });
    }
  };

  const handleClear = () => {
    setStrokes([]);
    setHistory([[]]);
    setHistoryIndex(0);
    sendDrawEvent({ type: 'clear', timestamp: Date.now() });
    toast({
      title: 'Canvas cleared',
      description: 'All drawings have been removed'
    });
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-background">
      <header className="flex items-center justify-between px-6 py-4 border-b border-border">
        <h1 className="text-2xl font-bold">Collaborative Canvas</h1>
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-sm text-muted-foreground">
            {isConnected ? 'Connected' : 'Disconnected'}
          </span>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <Toolbar
          tool={tool}
          color={color}
          width={width}
          onToolChange={setTool}
          onColorChange={setColor}
          onWidthChange={setWidth}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClear}
          canUndo={historyIndex > 0}
          canRedo={historyIndex < history.length - 1}
        />

        <div className="flex-1 relative">
          <Canvas
            strokes={strokes}
            currentStroke={currentStroke}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            users={users}
          />
        </div>

        <UserList
          users={users}
          currentUserId={currentUserId}
          currentUserColor={currentUserColor}
        />
      </div>
    </div>
  );
};

export default Index;
