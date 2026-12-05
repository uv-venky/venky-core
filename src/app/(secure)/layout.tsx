'use client';

import { AppProvider } from '@/components/sidebar/app-provider';
import { MiniLogo } from '@/app/login/mini-logo';
import {
  APP_NAME,
  APP_DESCRIPTION,
  DISABLE_HEADER_FILTERS_DEFAULT,
  IGNORE_CASE_DEFAULT,
  TEST_PASSWORD,
} from '@/lib/common/ui-constants';
import { deployConfig, AWS_REGION, GITHUB_REPO_NAME } from '@/lib/config/deploy-config';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AppProvider
      APP_NAME={APP_NAME}
      APP_DESCRIPTION={APP_DESCRIPTION}
      DISABLE_HEADER_FILTERS_DEFAULT={DISABLE_HEADER_FILTERS_DEFAULT}
      IGNORE_CASE_DEFAULT={IGNORE_CASE_DEFAULT}
      TEST_PASSWORD={TEST_PASSWORD}
      deployConfig={deployConfig}
      awsRegion={AWS_REGION}
      gitHubRepoName={GITHUB_REPO_NAME}
      customMiniLogo={MiniLogo}
      naturalLanguageSearchEnabled={false}
    >
      {children}
    </AppProvider>
  );
}
