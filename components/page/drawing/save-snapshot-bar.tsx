'use client';

import {FC, useState, type RefObject} from 'react';
import {Button} from '@/components/ui/button';
import {useRouter} from 'next/navigation';
import {uploadImg} from '@/app/actions/uploadimg';

interface SaveSnapshotBarProps {
    userId: string;
    userEmail: string;
    userName: string;
    canvasRef: RefObject<HTMLCanvasElement | null>;
    hasContent: boolean;
    elements: DrawElement[];
    canvasId?: string;
    initialTitle?: string;
}

export const SaveSnapshotBar: FC<SaveSnapshotBarProps> = ({userId, userEmail, userName, canvasRef, hasContent, elements, canvasId, initialTitle}) => {
    const [canvasTitle, setCanvasTitle] = useState(initialTitle ?? '');
    const [btnfetch, setBtnfetch] = useState(false);
    const router = useRouter();

    return (
        <div className=" mb-5 flex justify-between items-center pb-2 border-b border-black/10">
            <input
                type="text"
                className=" w-1/2 placeholder:text-gray-800 text-2xl font-bold focus:outline-none"
                placeholder="未命名"
                defaultValue={initialTitle}
                onChange={(e) => {
                    setCanvasTitle(e.target.value);
                }}
            />
            <Button
                disabled={btnfetch || !hasContent}
                variant={'outline'}
                onClick={async () => {
                    if (btnfetch) return;
                    setBtnfetch(true);
                    const res = await uploadImg({
                        userId,
                        filename: canvasTitle,
                        imgBase64url: canvasRef.current?.toDataURL().split('base64,')[1] as string,
                        email: userEmail,
                        name: userName,
                        elements: elements.map(({roughElement, ...rest}) => rest),
                        canvasId,
                    });

                    console.log('檢查 res: ', res);
                    if (res.code !== 200) {
                        alert('發生錯誤請再試一次!');
                        setBtnfetch(false);
                        return;
                    }

                    sessionStorage.setItem('addnewimg', 'true');
                    router.push('/profile');
                }}>
                儲存畫布快照
            </Button>
        </div>
    );
};
