import { JavaPathCard } from "@/components/settings/JavaPathCard";
import { GameDirCard } from "@/components/settings/GameDirCard";
import { VersionCard } from "@/components/settings/VersionCard";
import { ProfileCard } from "@/components/settings/ProfileCard";
import { MemoryCard } from "@/components/settings/MemoryCard";
import { LaunchCard } from "@/components/settings/LaunchCard";

export function LauncherPage() {
  return (
    <>
      <JavaPathCard />
      <GameDirCard />
      <VersionCard />
      <ProfileCard />
      <MemoryCard />
      <LaunchCard />
    </>
  );
}
