'use client';

import type React from 'react';

import {FC, MouseEvent, useEffect, useState, type RefObject} from 'react';
import Skeleton from 'react-loading-skeleton';

interface CanvasProps {
    canvasRef: RefObject<HTMLCanvasElement | null>;
    canvasContainerRef: RefObject<HTMLDivElement | null>;
    handleMouseDown: (e: MouseEvent) => void;
    handleMouseMove: (e: MouseEvent) => void;
    handleMouseUp: (e: MouseEvent) => void;
}

export const Canvas: FC<CanvasProps> = ({canvasRef, handleMouseDown, handleMouseMove, handleMouseUp, canvasContainerRef}) => {
    const [size, setSize] = useState<{width: number; height: number} | null>(null);

    useEffect(() => {
        if (!canvasContainerRef.current) return;
        const {width, height} = canvasContainerRef.current.getBoundingClientRect();
        setSize({width, height});
    }, [canvasContainerRef]);

    if (!size)
        return (
            <div className=" flex justify-center h-full items-center">
                <Skeleton
                    width={300}
                    height={30}></Skeleton>
            </div>
        );

    return (
        <>
            <canvas
                width={size.width}
                height={size.height}
                className=" bg-white "
                ref={canvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}></canvas>
        </>
    );
};
