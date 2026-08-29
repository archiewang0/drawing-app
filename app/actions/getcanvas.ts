'use server';

import connectDB from '@/lib/mongodb';
import ModelUser from '@/models/user';
import {authOptions} from '@/lib/auth';
import {getServerSession} from 'next-auth';

export async function getcanvas({canvasId}: {canvasId: string}) {
    await connectDB();

    try {
        const session = await getServerSession(authOptions);
        if (!session) return {error: '尚未登入'};

        const user = await ModelUser.findOne({userId: session.user.id, 'canvasImages._id': canvasId}, {'canvasImages.$': 1}).lean();

        const canvas = user?.canvasImages?.[0];
        if (!canvas) return {error: '找不到指定的畫布'};

        return {
            id: canvas._id.toString(),
            name: canvas.name,
            imageUrl: canvas.imageUrl,
            elements: (canvas.elements || []).map(
                (el): SerializableDrawElement => ({
                    id: el.id,
                    type: el.type,
                    x1: el.x1,
                    y1: el.y1,
                    x2: el.x2,
                    y2: el.y2,
                    text: el.text,
                    points: el.points,
                }),
            ),
        };
    } catch (error) {
        console.error('讀取畫布失敗:', error);
        return {error: '讀取畫布失敗'};
    }
}
