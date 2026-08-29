import {put, del} from '@vercel/blob';

// store 連接時 token 會用 store 名稱當前綴 (DRAWING_APP_BLOB_READ_WRITE_TOKEN), 不是 SDK 預設讀的 BLOB_READ_WRITE_TOKEN, 要手動指定
const token = process.env.DRAWING_APP_BLOB_READ_WRITE_TOKEN;

// 上傳畫布快照 (PNG base64, 不含 "data:image/png;base64," 前綴) 到 Vercel Blob
export async function uploadToBlob(base64Png: string, userId: string) {
    const buffer = Buffer.from(base64Png, 'base64');
    return put(`canvas/${userId}/${Date.now()}.png`, buffer, {
        access: 'public',
        contentType: 'image/png',
        token,
    });
}

// 用存在 DB 裡的 imageUrl 直接刪除 Blob 上的檔案
export async function deleteFromBlob(url: string) {
    await del(url, {token});
}
