'use client';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {Button} from '@/components/ui/button';
import {Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle} from '@/components/ui/card';
import {User} from 'lucide-react';
import {useSession, signOut} from 'next-auth/react';
import AddCanvas from './add-canvas';
import Skeleton from 'react-loading-skeleton';
import Container from './container';
import {finduser} from '../actions/finduser';
import {useEffect, useState} from 'react';
import ToastMessage from '@/components/ui/toast/toast';
import {DeleteImgDialog} from '@/components/page/profile/delete-dialog';
import {CanvasImageCard} from '@/components/page/profile/canvas-image-card';
import {ProfileSkeleton} from '@/components/page/profile/profile-skeleton';

function Profile() {
    const {data: session, status} = useSession();
    const [canvasImg, setCanvasImg] = useState<
        {
            _id: string;
            name: string;
            imageUrl: string;
            createdAt: string;
            hasElements: boolean;
        }[]
    >([]);
    const [fetchdata, setFetchData] = useState(true);
    const [showToast, setShowToast] = useState(false);
    const [toastInfo, settoastInfo] = useState({
        title: '',
        description: '',
        delay: 0,
    });
    const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
    const [deletImgTarget, setDeleteImgTarget] = useState({
        imgUrl: '',
        name: '',
        id: '',
    });

    useEffect(() => {
        if (sessionStorage.getItem('addnewimg')) {
            sessionStorage.removeItem('addnewimg');
            // eslint-disable-next-line react-hooks/set-state-in-effect -- 讀取 sessionStorage(外部系統)後才知道要不要顯示 toast, 且只在有旗標時觸發一次, 不是 cascading render
            settoastInfo({
                title: '新增成功',
                description: '可以查看你所繪畫的圖片',
                delay: 2000,
            });
            setShowToast(true);
        }
    }, []);

    const fetchCanvasImg = async () => {
        const user = await finduser({userId: session!.user.id});
        setFetchData(false);
        if (!user) return;
        setCanvasImg(
            user.canvasImages?.map((image) => ({
                _id: image._id,
                name: image.name || '',
                imageUrl: image.imageUrl,
                createdAt: image.createdAt || '',
                hasElements: image.hasElements,
            })) || [],
        );
    };

    useEffect(() => {
        const handler = setTimeout(() => {
            if (status !== 'loading' && session?.user && sessionStorage.getItem('addnewimg')) {
                fetchCanvasImg();
                return;
            }
            if (status !== 'loading' && session?.user) {
                fetchCanvasImg();
                return;
            }
        }, 500);

        return () => {
            clearTimeout(handler);
        };
    }, [status, session?.user]);

    if (status === 'loading') {
        return (
            <Container>
                <ProfileSkeleton />
            </Container>
        );
    }

    if (!session?.user) {
        return <></>;
    }

    const user = session.user as ExtendedUser;

    return (
        <>
            <Container>
                <Card className="w-full bg-white">
                    <CardHeader className="space-y-1">
                        <div className="flex items-center justify-start mb-4">
                            <Avatar className="h-24 w-24">
                                <AvatarImage
                                    src={user.image}
                                    alt={user.name || ''}
                                />
                                <AvatarFallback>
                                    <User className="h-12 w-12" />
                                </AvatarFallback>
                            </Avatar>

                            <div className=" ml-10">
                                <CardTitle className="text-2xl font-bold ">{user.name}</CardTitle>
                                <CardDescription>{user.email}</CardDescription>
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent className="grid gap-4">
                        <div>
                            <div className="text-xl font-medium">圖片快照</div>

                            <div className=" flex flex-wrap gap-4 mt-6">
                                {fetchdata && (
                                    <Skeleton
                                        count={3}
                                        width={400}
                                        height={40}
                                    />
                                )}
                                {!fetchdata && (
                                    <>
                                        <AddCanvas />

                                        {canvasImg.map((image, index) => (
                                            <CanvasImageCard
                                                key={image._id}
                                                image={image}
                                                images={canvasImg}
                                                index={index}
                                                onDeleteClick={() => {
                                                    setDeleteImgTarget({
                                                        imgUrl: image.imageUrl,
                                                        name: image.name,
                                                        id: image._id,
                                                    });
                                                    setOpenDeleteDialog(true);
                                                }}
                                            />
                                        ))}
                                    </>
                                )}

                                {showToast && (
                                    <ToastMessage
                                        open={showToast}
                                        onOpenChange={setShowToast}
                                        title={toastInfo.title}
                                        description={toastInfo.description}
                                        delay={toastInfo.delay}
                                    />
                                )}
                            </div>
                        </div>
                    </CardContent>

                    <CardFooter>
                        <div className=" w-full flex justify-end">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    signOut();
                                }}>
                                Sign Out
                            </Button>
                        </div>
                    </CardFooter>
                </Card>
            </Container>

            <DeleteImgDialog
                setToastinfo={settoastInfo}
                setShowToast={setShowToast}
                fetchCanvasImg={fetchCanvasImg}
                id={deletImgTarget.id}
                imgurl={deletImgTarget.imgUrl}
                name={deletImgTarget.name}
                open={openDeleteDialog}
                onOpenChange={setOpenDeleteDialog}
            />
        </>
    );
}

export default Profile;
