'use client';
import {FC, useEffect, useRef, useState} from 'react';
import {RoughCanvas} from 'roughjs/bin/canvas';
import {ActionEnum, ToolModeEnum} from '../../../enums/draw';
import {drawElement, hydrateElement} from '../../../lib/draw';
import {useHistory} from '../../../hooks/useHistory';
import {usePressedKeys} from '../../../hooks/usePressedKeys';
import {usePanZoom} from '../../../hooks/usePanZoom';
import {useUndoRedoShortcut} from '../../../hooks/useUndoRedoShortcut';
import {useDrawingInteractions} from '../../../hooks/useDrawingInteractions';
import {Canvas} from './canvas';
import {Toolbar} from './toolbar';
import {TextArea} from './textarea';
import {SaveSnapshotBar} from './save-snapshot-bar';
import {useSession} from 'next-auth/react';
import Loading from '@/components/ui/loading';
import {useSearchParams} from 'next/navigation';
import {getcanvas} from '@/app/actions/getcanvas';

interface pageProps {}

const DrawingComponent: FC<pageProps> = ({}) => {
    const {data: session, status} = useSession();
    const searchParams = useSearchParams();
    const canvasId = searchParams.get('canvasId') || undefined;

    const [elements, setElements, undo, redo] = useHistory<DrawElement[]>([]);
    const [action, setAction] = useState<ActionEnum>(ActionEnum.none);
    const [tool, setTool] = useState<ToolModeEnum>(ToolModeEnum.line);
    const [selectedElement, setSelectedElement] = useState<SelectedDrawElement | null>(null);
    const [loaded, setLoaded] = useState(false);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const canvasContainerRef = useRef<HTMLDivElement>(null);

    const textAreaRef = useRef<HTMLTextAreaElement>(null);

    const [canvasBounds, setCanvasBounds] = useState<{top: number; left: number} | null>(null);
    const [canvasName, setCanvasName] = useState<string | null>(canvasId ? null : '');

    const pressedKeys = usePressedKeys();
    const {panOffset, setPanOffset, scale, scaleOffset, setScaleOffset, onZoom} = usePanZoom(canvasRef, pressedKeys, loaded);

    const printConsole = () => {
        console.log();
        console.log(elements);
    };

    useEffect(() => {
        if (!canvasRef.current) return;
        const ctx = (canvasRef?.current as HTMLCanvasElement).getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        ctx.fillStyle = 'black';

        const scaledWidth = canvasRef.current.width * scale;
        const scaledHeight = canvasRef.current.height * scale;

        const scaleOffsetX = (scaledWidth - canvasRef.current.width) / 2;
        const scaleOffsetY = (scaledHeight - canvasRef.current.height) / 2;
        setScaleOffset({x: scaleOffsetX, y: scaleOffsetY});

        ctx.save();
        ctx.translate(panOffset.x * scale - scaleOffsetX, panOffset.y * scale - scaleOffsetY);
        ctx.scale(scale, scale);

        const roughCanvas = new RoughCanvas(canvasRef.current as HTMLCanvasElement);
        elements.forEach((el) => {
            if (action === ActionEnum.writing && selectedElement?.id === el.id) return;
            drawElement(roughCanvas, ctx, el);
        });
        ctx.restore();
    }, [canvasRef, loaded, elements, action, panOffset, scale]);

    useUndoRedoShortcut(undo, redo);

    useEffect(() => {
        const textArea = textAreaRef.current;
        if (!textArea) return;
        if (action === ActionEnum.writing && selectedElement) {
            new Promise((resolve) => setTimeout(resolve, 0)).then(() => {
                textArea.focus();
                textArea.value = selectedElement.text;
            });
        }
    }, [action, selectedElement]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- 只是把 canvas 元件延到 client mount 後才渲染以避免 SSR 不一致, 沒有 cascading render 的問題
        setLoaded(window && true);
    }, []);

    useEffect(() => {
        if (action === ActionEnum.writing && canvasRef.current) {
            const rect = canvasRef.current.getBoundingClientRect();
            setCanvasBounds({top: rect.top, left: rect.left});
        }
    }, [action]);

    useEffect(() => {
        if (!canvasId || !session?.user) return;
        let cancelled = false;
        getcanvas({canvasId}).then((res) => {
            if (cancelled || !res || 'error' in res) return;
            setElements(res.elements.map(hydrateElement), true);
            setCanvasName(res.name || '');
        });
        return () => {
            cancelled = true;
        };
    }, [canvasId, session?.user]);

    const {handleMouseDown, handleMouseMove, handleMouseUp, handleBlur} = useDrawingInteractions({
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
    });

    if (status === 'loading') return <Loading />;

    return (
        <div>
            {session?.user && canvasName !== null && (
                <SaveSnapshotBar
                    userId={session.user.id}
                    userEmail={session.user.email as string}
                    userName={session.user.name as string}
                    canvasRef={canvasRef}
                    hasContent={elements.length > 0}
                    elements={elements}
                    canvasId={canvasId}
                    initialTitle={canvasName}
                />
            )}

            <div className=" bg-white flex flex-wrap w-full overflow-hidden">
                <Toolbar
                    consoleElement={printConsole}
                    tool={tool}
                    setTool={setTool}
                    onUndo={undo}
                    onRedo={redo}
                    onZoomIn={onZoom}
                    scale={scale}
                />

                {action === ActionEnum.writing && selectedElement && canvasBounds && (
                    <TextArea
                        handleBlur={handleBlur}
                        textAreaRef={textAreaRef}
                        handleMouseMove={handleMouseMove}
                        handleMouseUp={handleMouseUp}
                        scale={scale}
                        panOffset={panOffset}
                        selectedElement={selectedElement}
                        canvasTop={canvasBounds.top}
                        canvasLeft={canvasBounds.left}
                        scaleOffset={scaleOffset}
                    />
                )}
                <div
                    ref={canvasContainerRef}
                    style={{height: '650px'}}
                    className="relative border border-gray-300 rounded-md overflow-hidden w-full">
                    {loaded && (
                        <Canvas
                            canvasRef={canvasRef}
                            handleMouseDown={handleMouseDown}
                            handleMouseMove={handleMouseMove}
                            handleMouseUp={handleMouseUp}
                            canvasContainerRef={canvasContainerRef}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export default DrawingComponent;
