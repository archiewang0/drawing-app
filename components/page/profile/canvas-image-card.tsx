import {Button} from '@/components/ui/button';
import {TrashIcon} from 'lucide-react';
import {ImageZoomDialog} from '@/components/page/profile/image-dialog';

interface CanvasImage {
    _id: string;
    name: string;
    imageUrl: string;
    createdAt: string;
}

interface CanvasImageCardProps {
    image: CanvasImage;
    images: CanvasImage[];
    index: number;
    onDeleteClick: () => void;
}

export function CanvasImageCard({image, images, index, onDeleteClick}: CanvasImageCardProps) {
    return (
        <div className=" inline-flex flex-wrap justify-center items-start overflow-hidden border w-1/6 h-52 border-gray-200 shadow-md rounded-md">
            <div className=" w-full h-1/2">
                <ImageZoomDialog
                    className=" h-full"
                    images={images}
                    initialIndex={index}
                    width={600}
                    height={300}
                />
            </div>
            <div className=" w-full p-2 relative border-t border-gray-200">
                <div className="flex justify-between items-center">
                    <span className=" font-light">{image.name || '未命名'}</span>

                    <Button
                        onClick={onDeleteClick}
                        className=" rounded-full shadow-md"
                        variant="default"
                        size="sm">
                        <TrashIcon
                            width={25}
                            height={25}
                            className=" text-red-200"
                        />
                    </Button>
                </div>

                <div className=" mt-2 text-xs text-black/30">
                    <p>建立時間:</p>
                    <p> {new Date(image.createdAt).toLocaleString()}</p>
                </div>
            </div>
        </div>
    );
}
