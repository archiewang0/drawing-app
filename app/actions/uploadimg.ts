'use server';
import {uploadToBlob, deleteFromBlob} from './uploadImgBlob';
import {finduser} from './finduser';
import {register} from './register';
import User from '@/models/user';
import {authOptions} from '@/lib/auth';
import {getServerSession} from 'next-auth';
// const storage = getStorage();
export async function uploadImg({
    userId,
    filename,
    imgBase64url,
    name,
    email,
    elements,
    canvasId,
}: {
    userId: string;
    filename: string;
    imgBase64url: string;
    name: string;
    email: string;
    elements?: SerializableDrawElement[];
    canvasId?: string;
}) {
    try {
        const blob = await uploadToBlob(imgBase64url, userId);
        const uploadurl = blob.url;

        if (canvasId) {
            // 從已存的畫布再次編輯後儲存 -> 覆蓋原本那一筆, 而不是新增
            const session = await getServerSession(authOptions);
            if (!session || session.user.id !== userId) throw new Error('沒有權限編輯這個畫布');

            const existing = await User.findOne({userId, 'canvasImages._id': canvasId}, {'canvasImages.$': 1}).lean();
            const oldImageUrl = existing?.canvasImages?.[0]?.imageUrl;

            const userUpdated = await User.findOneAndUpdate(
                {userId, 'canvasImages._id': canvasId},
                {
                    $set: {
                        'canvasImages.$.name': filename,
                        'canvasImages.$.imageUrl': uploadurl,
                        'canvasImages.$.elements': elements || [],
                    },
                },
                {new: true},
            );

            if (!userUpdated) throw new Error('更新失敗，找不到指定的畫布');

            if (oldImageUrl) {
                // 覆蓋成功後才清掉舊圖, 避免留下孤兒檔案; 刪除失敗不影響這次儲存結果
                deleteFromBlob(oldImageUrl).catch((error) => console.error('清除舊畫布快照失敗:', error));
            }

            return {
                code: 200,
                message: '畫布更新成功',
                data: {
                    id: userUpdated._id.toString(),
                    name: userUpdated.name,
                    email: userUpdated.email,
                    userId: userUpdated.userId,
                    canvasImages: userUpdated.canvasImages.map((i) => ({
                        _id: i._id.toString(),
                        name: i.name,
                        imageUrl: i.imageUrl,
                        createdAt: i.createdAt?.toISOString(),
                    })),
                    createdAt: userUpdated.createdAt?.toISOString(),
                    updatedAt: userUpdated.updatedAt?.toISOString(),
                },
            };
        }

        const user = await finduser({userId: userId});

        if (user?.error) {
            // 找不到使用者 新建立user資料
            const userRegistered = await register({
                userId,
                name,
                email,
                canvasImages: [
                    {
                        name: filename,
                        imageUrl: uploadurl,
                        elements,
                    },
                ],
            });

            return {
                code: 200,
                message: '使用者註冊成功',
                data: userRegistered,
            };
        }

        if (!user) throw new Error('使用者不存在');
        // 更新預約狀態
        const userUpdated = await User.findByIdAndUpdate(
            user.id,
            {
                $push: {canvasImages: {name: filename, imageUrl: uploadurl, elements}},
                updatedAt: new Date(),
            },
            {new: true},
        );

        if (!userUpdated) {
            throw new Error('更新失敗');
        }

        return {
            code: 200,
            message: '使用者更新成功',
            data: {
                id: userUpdated._id.toString(),
                name: userUpdated.name,
                email: userUpdated.email,
                userId: userUpdated.userId,
                canvasImages: userUpdated.canvasImages.map((i) => ({
                    _id: i._id.toString(),
                    name: i.name,
                    imageUrl: i.imageUrl,
                    createdAt: i.createdAt?.toISOString(),
                })),
                createdAt: userUpdated.createdAt?.toISOString(),
                updatedAt: userUpdated.updatedAt?.toISOString(),
            },
        };
    } catch (error) {
        console.error('上傳檔案時發生錯誤：', error);
        return {code: 500, message: error instanceof Error ? error.message : String(error)};
    }
}
