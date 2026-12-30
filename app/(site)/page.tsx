import { HomeView } from "@/components/home/views";
import InstalledAppRedirect from "@/components/home/installed-app-redirect";

export default function Home() {
  return (
    <>
      <InstalledAppRedirect />
      <HomeView />
    </>
  );
}
