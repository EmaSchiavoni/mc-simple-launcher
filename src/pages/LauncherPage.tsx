import { JavaPathCard } from "@/components/settings/JavaPathCard";
import { GameDirCard } from "@/components/settings/GameDirCard";
import { VersionCard } from "@/components/settings/VersionCard";
import { ProfileCard } from "@/components/settings/ProfileCard";
import { MemoryCard } from "@/components/settings/MemoryCard";
import { LaunchCard } from "@/components/settings/LaunchCard";

export function LauncherPage() {
  return (
    <>
      <div className="card-enter transition-all duration-300 hover:shadow-lg"><JavaPathCard /></div>
      <div className="card-enter transition-all duration-300 hover:shadow-lg"><GameDirCard /></div>
      <div className="card-enter transition-all duration-300 hover:shadow-lg"><VersionCard /></div>
      <div className="card-enter transition-all duration-300 hover:shadow-lg"><ProfileCard /></div>
      <div className="card-enter transition-all duration-300 hover:shadow-lg"><MemoryCard /></div>
      <div className="card-enter transition-all duration-300 hover:shadow-lg"><LaunchCard /></div>
    </>
  );
}
