type MateProfileAccess = { id: string; status: string; verificationStatus: string; profileVisibility: string };

/** Where a student can open an Academic Mate's profile, or null when that profile is not open to them. */
export function mateProfileHref(mate: MateProfileAccess): string | null {
  const open = mate.status === "ACTIVE" && mate.verificationStatus === "VERIFIED" && mate.profileVisibility !== "PRIVATE";
  return open ? `/student/academic-mate/${encodeURIComponent(mate.id)}` : null;
}
