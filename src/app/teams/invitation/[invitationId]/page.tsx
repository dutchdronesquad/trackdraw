import { InvitationPage } from "@/components/teams/InvitationPage";
export default function Page({ invitationId }: { invitationId: string }) {
  return <InvitationPage invitationId={invitationId} />;
}
