import { JavaPathCard } from "@/components/settings/JavaPathCard";
import { GameDirCard } from "@/components/settings/GameDirCard";
import { VersionCard } from "@/components/settings/VersionCard";
import { ProfileCard } from "@/components/settings/ProfileCard";
import { MemoryCard } from "@/components/settings/MemoryCard";

export function LauncherPage() {
  return (
    <div className="flex flex-wrap gap-6">
      <div className="card-enter transition-all duration-300 hover:shadow-lg flex-1 min-w-[320px]"><JavaPathCard /></div>
      <div className="card-enter transition-all duration-300 hover:shadow-lg flex-1 min-w-[320px]"><GameDirCard /></div>
      <div className="card-enter transition-all duration-300 hover:shadow-lg flex-1 min-w-[320px]"><VersionCard /></div>
      <div className="card-enter transition-all duration-300 hover:shadow-lg flex-1 min-w-[320px]"><ProfileCard /></div>
      <div className="card-enter transition-all duration-300 hover:shadow-lg flex-1 min-w-[320px]"><MemoryCard /></div>
    </div>
  );
}
