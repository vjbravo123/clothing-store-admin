import SuitForm from "@/features/suits/SuitForm";

export default async function AdminSuitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SuitForm id={id} />;
}
