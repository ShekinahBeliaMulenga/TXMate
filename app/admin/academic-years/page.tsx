import Link from "next/link";
import AdminPage from "@/components/admin/admin-page";
import { EmptyState, Panel } from "@/components/admin/admin-ui";
import AcademicYearsManager from "@/components/admin/academic-years-manager";
import { requireAdminPage } from "@/lib/admin/guard";
import { listAcademicYears } from "@/lib/admin/academic-years";

export const dynamic = "force-dynamic";

export default async function AdminAcademicYearsPage({ searchParams }: { searchParams: Promise<{ u?: string }> }) {
  const admin = await requireAdminPage("academic-years:manage");
  const { u } = await searchParams;
  const universities = await listAcademicYears(admin);
  const selected = universities.find((item) => item.id === u) ?? universities[0] ?? null;

  return (
    <AdminPage title="Academic years" description="Students are placed in the current academic year when they sign up, so every university needs exactly one marked as current.">
      {!selected ? (
        <Panel><EmptyState icon="university" title="No universities to manage" hint="Ask a platform admin to give you access to a university." /></Panel>
      ) : (
        <div className="space-y-4">
          {universities.length > 1 ? (
            <nav aria-label="University" className="flex flex-wrap gap-2">
              {universities.map((item) => (
                <Link key={item.id} href={`/admin/academic-years?u=${encodeURIComponent(item.id)}`} aria-current={item.id === selected.id ? "page" : undefined} className={`rounded-md border px-3 py-2 text-sm ${item.id === selected.id ? "border-[#7d1f2a] bg-[#7d1f2a] font-semibold text-white" : "border-[#d9d3cc] bg-white text-[#3a332f] hover:bg-[#faf8f6]"}`}>
                  {item.name}
                </Link>
              ))}
            </nav>
          ) : null}
          <AcademicYearsManager key={selected.id} university={selected} />
        </div>
      )}
    </AdminPage>
  );
}
