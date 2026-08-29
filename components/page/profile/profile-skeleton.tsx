import {Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription} from '@/components/ui/card';
import Skeleton from 'react-loading-skeleton';

export function ProfileSkeleton() {
    return (
        <Card className="w-full bg-white">
            <CardHeader className="space-y-1">
                <div className="flex items-center justify-start mb-4">
                    <Skeleton
                        circle
                        width={96}
                        height={96}
                    />

                    <div className=" ml-10">
                        <CardTitle className="text-2xl font-bold ">
                            <Skeleton width={100} />
                        </CardTitle>
                        <CardDescription>
                            <Skeleton width={200} />
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>

            <CardContent className="grid gap-4">
                <div>
                    <div className=" flex flex-wrap gap-4 mt-6">
                        <Skeleton
                            count={3}
                            width={400}
                            height={40}
                        />
                    </div>
                </div>
            </CardContent>

            <CardFooter>
                <div className=" w-full flex justify-end">
                    <Skeleton
                        width={100}
                        height={30}
                    />
                </div>
            </CardFooter>
        </Card>
    );
}
