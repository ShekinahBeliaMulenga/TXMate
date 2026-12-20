"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ProfileView from "@/components/student/academic-mate-profile/profile-view";
import ProfileSkeleton from "@/components/student/academic-mate-profile/profile-skeleton";
import { Icon } from "@/components/ui/icon";
import MateProfileRequired from "@/components/student/mate-profile-required";
import { isMateProfileMissing } from "@/lib/client/mate-profile-missing";

type Own = { id: string; status: string; verificationStatus: string; profileVisibility: string };

/** Why students cannot find this profile yet, or null when they can. Mirrors the rules of the public profile service. */
function hiddenReason(own: Own): string | null {
  if (own.status !== "ACTIVE") return "Your profile is not active, so students cannot find it.";
  if (own.verificationStatus !== "VERIFIED") return "Students can find your profile once it is verified.";
  if (own.profileVisibility === "PRIVATE") return "Your profile visibility is set to Private, so students cannot find it.";
  return null;
}

/**
 * The owner's preview. It renders the same profile screen students get, from the same service, so what the owner
 * sees here is what a student sees when they open this Academic Mate.
 */
export default function AcademicMateProfilePreviewPage() {
  const [own, setOwn] = useState<Own | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noProfile, setNoProfile] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch("/api/student/academic-mate/profile", { method: "GET", headers: { Accept: "application/json" }, cache: "no-store", signal: controller.signal });
        const body = (await response.json().catch(() => ({}))) as { error?: string; profile?: Own };
        if (isMateProfileMissing(response.status, body.error)) { setNoProfile(true); return; }
        if (!response.ok || !body.profile?.id) throw new Error(body.error || "Unable to load your Academic Mate profile.");
        setOwn(body.profile);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load your Academic Mate profile.");
      }
    })();
    return () => controller.abort();
  }, []);

  if (noProfile) {
    return (
      <main className="min-h-screen bg-[#f4f1ed] px-3 py-6 sm:px-6 lg:px-8">
        <MateProfileRequired service="your profile" />
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-[#f4f1ed] px-3 py-6 sm:px-6 lg:px-8">
        <div role="alert" className="mx-auto max-w-md rounded-2xl border border-[#e2d9d0] bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-[#282321]">Couldn’t load your Academic Mate profile</h1>
          <p className="mt-2 text-[13px] leading-5 text-[#6d6260]">{error}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-[#7d1f2a] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2">Try again</button>
        </div>
      </main>
    );
  }

  const banner = (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-[#e2d9d0] bg-white px-4 py-2.5 text-[13px] text-[#4e4742]">
      <p className="flex items-start gap-2">
        <Icon name="eye" className="mt-0.5 h-4 w-4 shrink-0 text-[#7d1f2a]" />
        <span>
          <span className="font-semibold text-[#282321]">Preview.</span> This is how students see your profile.
          {own && hiddenReason(own) ? <span className="block text-[#8a6410]">{hiddenReason(own)}</span> : null}
        </span>
      </p>
      <Link href="/student/academic-mate/edit" className="inline-flex items-center gap-1.5 font-semibold text-[#7d1f2a] hover:underline hover:underline-offset-2">
        <Icon name="pencil" className="h-3.5 w-3.5" />
        Edit profile
      </Link>
    </div>
  );

  if (!own) {
    return (
      <main className="min-h-screen bg-[#f4f1ed] px-3 py-3 sm:px-6 sm:py-4 lg:px-10 lg:py-8">
        <div className="mx-auto mb-3 max-w-6xl lg:mb-5">{banner}</div>
        <ProfileSkeleton />
      </main>
    );
  }
  return <ProfileView profileId={own.id} banner={banner} />;
}
