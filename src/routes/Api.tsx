import { FunctionComponent } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { API_METADATA } from '@/config/seo';
import useAnalyticsPageView from '@/hooks/useAnalyticsPageView';
import usePageMetadata from '@/hooks/usePageMetadata';

const ApiPage: FunctionComponent = () => {
  usePageMetadata(API_METADATA);
  useAnalyticsPageView({ path: '/api' });

  return (
    <div className="bg-background text-foreground h-screen w-full overflow-y-auto antialiased">
      <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-5">
        <SiteHeader />

        <main className="flex flex-1 flex-col justify-center py-20 md:py-28">
          <h1 className="text-[40px] font-semibold leading-[1.04] tracking-tight sm:text-6xl">
            API coming <span className="text-tpscalls-primary">soon.</span>
          </h1>
        </main>

        <SiteFooter
          actions={
            <Button asChild variant="outline" className="h-11 px-4">
              <Link to="/">Back to map</Link>
            </Button>
          }
        />
      </div>
    </div>
  );
};

export default ApiPage;
