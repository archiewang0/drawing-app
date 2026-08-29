import {Schema, model, models, Document, InferSchemaType, Model} from 'mongoose';
import {ToolModeEnum} from '@/enums/draw';

// 可重新編輯的畫布元素, 對應 SerializableDrawElement, 不存 roughElement (畫布重繪時才需要, 可用其他欄位重新產生)
export interface IDrawElement {
    id: number;
    type: ToolModeEnum;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    text: string;
    points: {x: number; y: number}[];
}

const DrawElementSchema = new Schema(
    {
        id: {type: Number, required: true},
        type: {type: String, enum: Object.values(ToolModeEnum), required: true},
        x1: {type: Number, required: true},
        y1: {type: Number, required: true},
        x2: {type: Number, required: true},
        y2: {type: Number, required: true},
        text: {type: String, default: ''},
        points: {type: [{x: Number, y: Number}], default: []},
    },
    {_id: false},
);

export interface ICanvas extends Document {
    _id: Schema.Types.ObjectId;
    name?: string;
    imageUrl: string;
    // 有值代表可以再次載入編輯; 舊資料(只存截圖)沒有這個欄位, 只能檢視/刪除
    elements?: IDrawElement[];
    createdAt?: Date;
    updatedAt?: Date;
}

const CanvasSchema = new Schema(
    {
        imageUrl: {type: String, required: true},
        name: {type: String, required: false},
        elements: {type: [DrawElementSchema], required: false},
    },
    {
        timestamps: true,
    },
);

// Infer the TypeScript type from the schema
// type ICanvas = InferSchemaType<typeof CanvasSchema>;

export interface IUser extends Document {
    _id: Schema.Types.ObjectId;
    userId: string;
    name: string;
    email: string;
    canvasImages: ICanvas[];
    createdAt?: Date;
    updatedAt?: Date;
}

const userSchema = new Schema<IUser>(
    {
        userId: {
            type: String,
            required: true,
            unique: true,
        },
        name: {
            type: String,
            required: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
        },
        canvasImages: {type: [CanvasSchema], default: []}, // 陣列存放 DrawElement
    },
    {
        timestamps: true,
    },
);

const ModelUser: Model<IUser> = models.User || model<IUser>('User', userSchema);

export default ModelUser;
