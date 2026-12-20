import Link from "next/link";
import { Icon } from "@/components/ui/icon";

/** What a student sees on an Academic Mate page before they have created an Academic Mate profile. */
export default function MateProfileRequired({ service }: { service: string }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-[#e2d9d0] bg-white p-6 text-center shadow-sm">
      <span aria-hidden="true" className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#f6e7e9] text-[#7d1f2a]">
        <Icon name="academic" className="h-5 w-5" />
      </span>
      <h2 className="mt-3 text-lg font-semibold tracking-tight text-[#282321]">Create your Academic Mate profile first</h2>
      <p className="mt-2 text-[13px] leading-5 text-[#6d6260]">
        {`You need an Academic Mate profile before you can use ${service}. Add your details once, then come back here.`}
      </p>
      <Link href="/student/academic-mate/edit" className="mt-4 inline-flex items-center justify-center rounded-xl bg-[#7d1f2a] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2">
        Create your Academic Mate profile
      </Link>
    </div>
  );
}
