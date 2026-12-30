"use client";

import { useRouter } from "next/navigation";
import AcademicImportPanel from "./academic-import-panel";
import CourseImportPanel from "./course-import-panel";

/** The two CSV imports for one university, next to the structure they fill in. */
export default function StructureImports({ universityId, universityName }: { universityId: string; universityName: string }) {
  const router = useRouter();
  const refresh = () => router.refresh();
  return (
    <div className="space-y-8 rounded-md border border-[#e4ded8] bg-[#faf9f7] px-4 py-5">
      <AcademicImportPanel universityId={universityId} universityName={universityName} onImported={refresh} />
      <CourseImportPanel universityId={universityId} universityName={universityName} onImported={refresh} />
    </div>
  );
}
