import OfferingFormScreen from "@/components/student/offerings/offering-form-screen";

export default async function EditOfferingPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  return <OfferingFormScreen offeringId={offeringId} />;
}
