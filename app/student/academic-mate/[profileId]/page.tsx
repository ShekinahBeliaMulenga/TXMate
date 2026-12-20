"use client";

import { useParams } from "next/navigation";
import ProfileView from "@/components/student/academic-mate-profile/profile-view";

export default function PublicAcademicMateProfilePage() {
  const { profileId } = useParams<{ profileId: string }>();
  return <ProfileView profileId={profileId} />;
}
