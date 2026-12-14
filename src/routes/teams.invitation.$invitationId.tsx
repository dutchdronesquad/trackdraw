import { createFileRoute } from "@tanstack/react-router";
import InvitationPage from "@/app/teams/invitation/[invitationId]/page";
export const Route = createFileRoute("/teams/invitation/$invitationId")({
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "same-origin" },
    ],
  }),
  component: View,
});
function View() {
  const { invitationId } = Route.useParams();
  return <InvitationPage invitationId={invitationId} />;
}
