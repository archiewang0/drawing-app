import {useEffect} from 'react';

export const useUndoRedoShortcut = (undo: () => void, redo: () => void) => {
    useEffect(() => {
        const undoRedoHandler = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
                if (e.shiftKey) redo();
                else undo();
            }
        };

        window.addEventListener('keydown', undoRedoHandler);
        return () => window.removeEventListener('keydown', undoRedoHandler);
    }, [undo, redo]);
};
