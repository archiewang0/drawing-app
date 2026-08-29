import {MouseEvent, FocusEvent, useState, type Dispatch, type SetStateAction, type RefObject} from 'react';
import {ToolModeEnum, ActionEnum, ElementPositionEnum, CursorStyleEnum} from '@/enums/draw';
import {createElement, cursorForPosition, resizedCoordinates, drawElement, adjustmentRequired, getElementAtPosition, adjustElementCoordinates} from '@/lib/draw';

interface UseDrawingInteractionsParams {
    canvasRef: RefObject<HTMLCanvasElement | null>;
    elements: DrawElement[];
    setElements: (action: DrawElement[] | ((prev: DrawElement[]) => DrawElement[]), overwrite?: boolean) => void;
    tool: ToolModeEnum;
    action: ActionEnum;
    setAction: (action: ActionEnum) => void;
    selectedElement: SelectedDrawElement | null;
    setSelectedElement: (element: SelectedDrawElement | null) => void;
    panOffset: PositionXY;
    setPanOffset: Dispatch<SetStateAction<PositionXY>>;
    scale: number;
    scaleOffset: PositionXY;
    pressedKeys: Set<unknown>;
}

export const useDrawingInteractions = ({
    canvasRef,
    elements,
    setElements,
    tool,
    action,
    setAction,
    selectedElement,
    setSelectedElement,
    panOffset,
    setPanOffset,
    scale,
    scaleOffset,
    pressedKeys,
}: UseDrawingInteractionsParams) => {
    const [startPanMousePosition, setStartPanMousePosition] = useState<PositionXY>({x: 0, y: 0});

    const getMouseCoordinates = (data: {x: number; y: number}) => {
        const clientX = (data.x - panOffset.x * scale + scaleOffset.x) / scale;
        const clientY = (data.y - panOffset.y * scale + scaleOffset.y) / scale;

        return {clientX, clientY};
    };

    const computePointInCanvas = (e: MouseEvent): {x: number; y: number} | undefined => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        return {x, y};
    };

    const updateElement = (id: number, x1: number, y1: number, x2: number, y2: number, type: ToolModeEnum, option?: {text: string}) => {
        const elementsCopy = [...elements];
        switch (type) {
            case ToolModeEnum.line:
            case ToolModeEnum.rectangle:
                elementsCopy[id] = createElement(id, x1, y1, x2, y2, type);
                break;
            case ToolModeEnum.pencil:
                elementsCopy[id].points = [...elementsCopy[id].points, {x: x2, y: y2}];
                break;
            case ToolModeEnum.text:
                const canvasElement = canvasRef.current as HTMLCanvasElement;
                if (!option) return;
                const textWidth = canvasElement.getContext('2d')?.measureText(option.text).width;
                const textHight = 24;
                if (!textWidth) return;
                elementsCopy[id] = {
                    ...createElement(id, x1, y1, x1 + textWidth, y1 + textHight, type),
                    text: option.text,
                };
                break;
        }
        setElements(elementsCopy, true);
    };

    const handleMouseDown = (e: MouseEvent) => {
        if (action === ActionEnum.writing) return;

        const currentCursorPosition = computePointInCanvas(e);
        if (!currentCursorPosition) return;
        const {clientX, clientY} = getMouseCoordinates(currentCursorPosition);

        if (e.button === 1 || pressedKeys.has(' ')) {
            setAction(ActionEnum.panning);
            setStartPanMousePosition({x: clientX, y: clientY});
            return;
        }

        if (tool === ToolModeEnum.selector) {
            // 找到有position得element
            const element = getElementAtPosition(clientX, clientY, elements);
            if (element) {
                if (element.type === ToolModeEnum.pencil) {
                    const xOffsets = element.points.map((point) => clientX - point.x);
                    const yOffsets = element.points.map((point) => clientY - point.y);
                    // 將鉛筆寫入 selectedElement
                    setSelectedElement({...element, xOffsets, yOffsets});
                } else {
                    const offsetX = clientX - element.x1;
                    const offsetY = clientY - element.y1;
                    setSelectedElement({...element, offsetX, offsetY});
                }
                if (element.position === ElementPositionEnum.inside) {
                    setAction(ActionEnum.moving);
                } else {
                    setAction(ActionEnum.resize);
                }
            }
        } else {
            const id = elements.length;
            const defaultElement = createElement(id, clientX, clientY, clientX, clientY, tool);
            // 先建立default , 當滑鼠移動時, 再將此element 進行update
            setElements((pre) => [...pre, defaultElement]);

            // 進行畫圖 element 就成為selectedElement , offset offsetY position 都先帶入default值
            setSelectedElement({...defaultElement, offsetX: 0, offsetY: 0, xOffsets: [], yOffsets: [], position: null});
            setAction(tool === ToolModeEnum.text ? ActionEnum.writing : ActionEnum.drawing);
        }
    };

    const handleMouseMove = (e: MouseEvent) => {
        const currentCursorPosition = computePointInCanvas(e);
        if (!currentCursorPosition) return;
        const {clientX, clientY} = getMouseCoordinates(currentCursorPosition);

        if (action === ActionEnum.panning) {
            const deltaX = clientX - startPanMousePosition.x;
            const deltaY = clientY - startPanMousePosition.y;
            setPanOffset({
                x: panOffset.x + deltaX,
                y: panOffset.y + deltaY,
            });
            return;
        }

        // cursor 變化
        if (tool === ToolModeEnum.selector) {
            const element = getElementAtPosition(clientX, clientY, elements);
            (e.target as HTMLCanvasElement).style.cursor = element ? cursorForPosition(element.position!) : CursorStyleEnum.default;
        }

        if (action === ActionEnum.drawing) {
            // 剛剛mouseDown產生的 element
            const getElementIdx = elements.length - 1;
            // 將default element x1 , y1 位置取出
            const {id, x1, y1} = elements[getElementIdx];
            updateElement(id, x1, y1, clientX, clientY, tool);
        } else if (action === ActionEnum.moving) {
            if (!selectedElement) return;
            if (selectedElement.type === ToolModeEnum.pencil) {
                const newPoints = selectedElement.points.map((point, index) => {
                    return {
                        x: clientX - selectedElement.xOffsets[index],
                        y: clientY - selectedElement.yOffsets[index],
                    };
                });
                const elementsCopy = [...elements];
                elementsCopy[selectedElement.id].points = newPoints;
                setElements(elementsCopy, true);
            } else {
                const {id, x1, x2, y1, y2, type, offsetX, offsetY} = selectedElement;
                const width = x2 - x1;
                const height = y2 - y1;
                const newX1 = clientX - offsetX;
                const newY1 = clientY - offsetY;
                const options = type === ToolModeEnum.text ? {text: selectedElement.text} : undefined;
                updateElement(id, newX1, newY1, newX1 + width, newY1 + height, type, options);
            }
        } else if (action === ActionEnum.resize) {
            if (!selectedElement) return;
            const {id, type, position, ...coordinates} = selectedElement;
            const resizeResult = resizedCoordinates(clientX, clientY, position!, coordinates);
            if (!resizeResult) return;
            const {x1, y1, x2, y2} = resizeResult;
            updateElement(id, x1, y1, x2, y2, type);
        }
    };

    const handleMouseUp = (e: MouseEvent) => {
        const currentCursorPosition = computePointInCanvas(e);
        if (!currentCursorPosition) return;
        const {clientX, clientY} = getMouseCoordinates(currentCursorPosition);

        if (selectedElement) {
            if (selectedElement.type === ToolModeEnum.text && clientX - selectedElement.offsetX === selectedElement.x1 && clientY - selectedElement.offsetY === selectedElement.y1) {
                setAction(ActionEnum.writing);
                return;
            }

            const lastIdx = selectedElement?.id;
            const {id, type} = elements[lastIdx];
            // adjustmentRequired(type) 檢查型別是否 line 或是 rectangle
            if ((action === ActionEnum.drawing || action === ActionEnum.resize) && adjustmentRequired(type)) {
                const {x1, y1, x2, y2} = adjustElementCoordinates(elements[lastIdx]);
                updateElement(id, x1, y1, x2, y2, type);
            }
        }

        if (action === ActionEnum.writing) {
            return;
        }

        setAction(ActionEnum.none);
        setSelectedElement(null);
    };

    const handleBlur = (e: FocusEvent) => {
        if (!selectedElement) return;
        const {id, x1, y1, type} = selectedElement;
        setAction(ActionEnum.none);
        setSelectedElement(null);
        const blurTarget = e.target as HTMLTextAreaElement;
        updateElement(id, x1, y1, 0, 0, type, {text: blurTarget.value});
    };

    return {handleMouseDown, handleMouseMove, handleMouseUp, handleBlur};
};
