import {FC, Suspense} from 'react';
import DrawingComponent from '@/components/page/drawing/drawing';
import Loading from '@/components/ui/loading';

interface pageProps {}

const Page: FC<pageProps> = ({}) => {
    return (
        <div className="container mx-auto px-4 py-8">
            <Suspense fallback={<Loading />}>
                <DrawingComponent />
            </Suspense>
        </div>
    );
};

export default Page;
