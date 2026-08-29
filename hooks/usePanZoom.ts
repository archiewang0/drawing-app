import {useEffect, useState, type RefObject} from 'react';

export const usePanZoom = (canvasRef: RefObject<HTMLCanvasElement | null>, pressedKeys: Set<unknown>) => {
    const [panOffset, setPanOffset] = useState<PositionXY>({x: 50, y: 50});
    const [scale, setScale] = useState<number>(1);
    const [scaleOffset, setScaleOffset] = useState<PositionXY>({x: 0, y: 0});

    const onZoom = (delta: number) => {
        if (delta === 1) {
            setScale(1);
        } else {
            setScale((pre) => Math.min(Math.max(pre + delta, 0.1), 20));
        }
    };

    useEffect(() => {
        const canvas = canvasRef.current as HTMLCanvasElement;
        if (!canvasRef.current) return;
        const panOrZoomFunction = (e: WheelEvent) => {
            if (pressedKeys.has('Meta') || pressedKeys.has('Control')) {
                onZoom(e.deltaY * -0.01);
            } else {
                setPanOffset((pre) => ({
                    x: pre.x - e.deltaX,
                    y: pre.y - e.deltaY,
                }));
            }
        };
        canvas.addEventListener('wheel', panOrZoomFunction);
        return () => canvas.removeEventListener('wheel', panOrZoomFunction);
    }, [canvasRef, canvasRef.current, pressedKeys]);

    return {panOffset, setPanOffset, scale, scaleOffset, setScaleOffset, onZoom};
};
