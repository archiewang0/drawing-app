
interface DrawElement extends PositionXYXY{
    id: number
    roughElement: Drawable
    type: ToolModeEnum
    points: PositionXY[] //如果不是鉛筆的話 points []
    text: string
}

// 可存進 DB 的 DrawElement, roughElement 是畫布重繪時才需要的衍生資料, 不需要存
type SerializableDrawElement = Omit<DrawElement, 'roughElement'>

// 選到的DrawElement
interface SelectedDrawElement extends DrawElement {
    offsetX: number
    offsetY: number
    xOffsets: number[] // pencil用, 其他就為 []
    yOffsets: number[] // pencil用, 其他就為 []
    position: ElementPositionEnum | null
}

interface PositionXY{
    x: number
    y: number
}

interface PositionXYXY {
    x1: number
    y1: number
    x2: number
    y2: number
}