import { useRef, useEffect, useState } from 'react';

interface ResizeHandleProps {
  onResize: (delta: number) => void;
  direction: 'left' | 'right';
}

export default function ResizeHandle({ onResize, direction }: ResizeHandleProps) {
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef(0);
  const onResizeRef = useRef(onResize);

  // Keep onResize ref updated without causing effect re-runs
  useEffect(() => {
    onResizeRef.current = onResize;
  }, [onResize]);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
    startXRef.current = e.clientX;
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - startXRef.current;
      startXRef.current = e.clientX;

      // For right panel, invert the delta (dragging left = larger panel)
      const adjustedDelta = direction === 'right' ? -delta : delta;
      onResizeRef.current(adjustedDelta);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    // Set cursor on body during drag
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, direction]);

  return (
    <div
      onMouseDown={handleMouseDown}
      className="w-2 flex-shrink-0 cursor-col-resize group relative"
      style={{ touchAction: 'none' }}
    >
      {/* Wider invisible hit area */}
      <div className="absolute inset-y-0 -left-1 -right-1 cursor-col-resize" />
      {/* Visible line */}
      <div
        className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 transition-all ${
          isDragging
            ? 'bg-primary w-1'
            : 'bg-transparent group-hover:bg-primary/70 group-hover:w-1'
        }`}
      />
    </div>
  );
}
