import { useState, useCallback, useEffect, useRef } from 'react';

const MAX_HISTORY = 50;

export default function useHistory(initialState) {
  const [history, setHistory] = useState([initialState]);
  const [index, setIndex] = useState(0);
  const skipRef = useRef(false);

  const state = history[index];

  const push = useCallback((newState) => {
    if (skipRef.current) { skipRef.current = false; return; }
    setHistory(prev => {
      const trimmed = prev.slice(0, index + 1);
      const next = [...trimmed, newState];
      if (next.length > MAX_HISTORY) next.shift();
      return next;
    });
    setIndex(prev => Math.min(prev + 1, MAX_HISTORY - 1));
  }, [index]);

  const undo = useCallback(() => {
    setIndex(prev => Math.max(0, prev - 1));
    skipRef.current = true;
  }, []);

  const redo = useCallback(() => {
    setIndex(prev => Math.min(history.length - 1, prev + 1));
    skipRef.current = true;
  }, [history.length]);

  const canUndo = index > 0;
  const canRedo = index < history.length - 1;

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo]);

  return { state, push, undo, redo, canUndo, canRedo };
}
