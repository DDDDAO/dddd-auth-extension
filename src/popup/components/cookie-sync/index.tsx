/**
 * Cookie 同步 Tab 组件
 * 包装现有的 Cookie 同步功能
 */

import { DDCookie, EnumPlatform } from "@/types/auth";
import { BackgroundFetchedCookiesOrJwtTokenList } from "../background-fetched-cookies-list";
import { AuthMethodsList } from "../auth-methods-list";

interface CookieSyncTabProps {
  authMethods: DDCookie[];
  actionLoading: number | null;
  onDelete: (id: number, platform: EnumPlatform) => void;
}

export function CookieSyncTab({
  authMethods,
  actionLoading,
  onDelete,
}: CookieSyncTabProps) {
  return (
    <div className="space-y-6">
      <BackgroundFetchedCookiesOrJwtTokenList authMethods={authMethods} />
      <AuthMethodsList
        methods={authMethods}
        actionLoading={actionLoading}
        onUpdate={() => {}}
        onDelete={onDelete}
      />
    </div>
  );
}
