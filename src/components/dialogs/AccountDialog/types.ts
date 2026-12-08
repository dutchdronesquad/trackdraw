import type { ApiKeyProjectAccess } from "@/lib/api/project-access";
export type AccountDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialView?: AccountDialogView;
  view?: AccountDialogView;
  onViewChange?: (view: AccountDialogView) => void;
  mobile?: boolean;
  embedded?: boolean;
};

export type AccountDialogView =
  | "profile"
  | "security"
  | "privacy"
  | "teams"
  | "connectedApps"
  | "apiKeys"
  | "danger";

export type AccountApiKey = {
  id: string;
  name: string | null;
  start: string | null;
  enabled: boolean;
  permissions: Record<string, string[]> | null;
  projectAccess: ApiKeyProjectAccess;
  createdAt: string | null;
  expiresAt: string | null;
  lastRequest: string | null;
};

export type CreatedAccountApiKey = AccountApiKey & {
  key: string;
};
