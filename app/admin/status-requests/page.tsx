import AdminPage from "@/components/admin/admin-page";
import StatusRequestsQueue from "@/components/admin/status-requests-queue";

export const dynamic = "force-dynamic";

export default function AdminStatusRequestsPage() {
  return (
    <AdminPage title="Status requests" description="Students asking to be shown as awaiting graduation or as a graduate. Read the documents, then approve or reject.">
      <StatusRequestsQueue />
    </AdminPage>
  );
}
