import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Brush, Eraser, Undo, Redo, Trash2 } from 'lucide-react';

interface ToolbarProps {
  tool: 'brush' | 'eraser';
  color: string;
  width: number;
  onToolChange: (tool: 'brush' | 'eraser') => void;
  onColorChange: (color: string) => void;
  onWidthChange: (width: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const COLORS = [
  '#000000', '#FF0000', '#00FF00', '#0000FF',
  '#FFFF00', '#FF00FF', '#00FFFF', '#FFA500',
  '#800080', '#FFC0CB'
];

export const Toolbar = ({
  tool,
  color,
  width,
  onToolChange,
  onColorChange,
  onWidthChange,
  onUndo,
  onRedo,
  onClear,
  canUndo,
  canRedo
}: ToolbarProps) => {
  return (
    <div className="flex flex-col gap-4 p-4 bg-card border-r border-border">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Tools</span>
        <div className="flex gap-2">
          <Button
            variant={tool === 'brush' ? 'default' : 'outline'}
            size="icon"
            onClick={() => onToolChange('brush')}
          >
            <Brush className="h-4 w-4" />
          </Button>
          <Button
            variant={tool === 'eraser' ? 'default' : 'outline'}
            size="icon"
            onClick={() => onToolChange('eraser')}
          >
            <Eraser className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Colors</span>
        <div className="grid grid-cols-5 gap-2">
          {COLORS.map(c => (
            <button
              key={c}
              className={`w-8 h-8 rounded-full border-2 ${
                color === c ? 'border-primary' : 'border-border'
              }`}
              style={{ backgroundColor: c }}
              onClick={() => onColorChange(c)}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Brush Size: {width}px</span>
        <Slider
          value={[width]}
          onValueChange={([value]) => onWidthChange(value)}
          min={1}
          max={50}
          step={1}
        />
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Actions</span>
        <div className="flex flex-col gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onUndo}
            disabled={!canUndo}
          >
            <Undo className="h-4 w-4 mr-2" />
            Undo
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onRedo}
            disabled={!canRedo}
          >
            <Redo className="h-4 w-4 mr-2" />
            Redo
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={onClear}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Clear
          </Button>
        </div>
      </div>
    </div>
  );
};
