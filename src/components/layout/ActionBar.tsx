import { useTranslation } from "react-i18next";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLauncherStore, type ProfileInfo } from "@/store/launcher-store";

const blockImages: Record<string, string> = import.meta.glob(
  "/src/assets/img/blocks/*.png",
  { eager: true, query: "?url", import: "default" },
) as Record<string, string>;

const blockKeys = Object.keys(blockImages).sort();

function getBlockIndex(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % blockKeys.length;
}

function getBlockUrl(id: string): string {
  const idx = getBlockIndex(id);
  return blockKeys[idx] ? blockImages[blockKeys[idx]] : "";
}

function BlockIcon({ profile, size = 28 }: { profile: ProfileInfo; size?: number }) {
  const src = getBlockUrl(profile.id);
  if (!src) return null;
  return (
    <img
      src={src}
      alt=""
      className="shrink-0 rounded object-cover"
      style={{ width: size, height: size }}
    />
  );
}

export function ActionBar() {
  const { t } = useTranslation();

  const profiles = useLauncherStore((s) => s.profiles);
  const activeProfileId = useLauncherStore((s) => s.activeProfileId);
  const switchProfile = useLauncherStore((s) => s.switchProfile);
  const javaPath = useLauncherStore((s) => s.javaPath);
  const gameDir = useLauncherStore((s) => s.gameDir);
  const selectedVersion = useLauncherStore((s) => s.selectedVersion);
  const username = useLauncherStore((s) => s.username);
  const isLaunching = useLauncherStore((s) => s.isLaunching);
  const launch = useLauncherStore((s) => s.launch);
  const setCreateProfilePending = useLauncherStore((s) => s.setCreateProfilePending);

  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  const canLaunch = !!(javaPath && gameDir && selectedVersion && username && !isLaunching);

  const getDisabledReason = () => {
    if (!javaPath) return t("common.noJava");
    if (!gameDir) return t("common.noGameDir");
    if (!selectedVersion) return t("common.noVersion");
    if (!username) return "Username is required";
    return null;
  };

  const disabledReason = getDisabledReason();

  const scrollToSettings = () => {
    document.getElementById("settings")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="absolute bottom-0 left-0 right-0 z-10 flex items-center h-16 px-4 bg-background/80 backdrop-blur-xl border-t border-border">
      <div className="w-64">
        {profiles.length > 0 && activeProfile ? (
          <Select value={activeProfileId} onValueChange={(id) => {
            if (id === "__new__") {
              setCreateProfilePending(true);
              scrollToSettings();
            } else {
              switchProfile(id);
            }
          }}>
            <SelectTrigger className="h-auto w-full bg-background/30 border-border/30 px-2 py-2">
              <div className="flex items-center gap-2.5 w-full">
                <BlockIcon profile={activeProfile} size={28} />
                <div className="flex flex-col min-w-0 flex-1 items-start">
                  <span className="text-sm font-semibold leading-tight truncate">
                    {activeProfile.name}
                  </span>
                  <span className="text-xs text-muted-foreground/70 leading-tight truncate">
                    {activeProfile.selectedVersion || t("card.version.noVersions")}
                  </span>
                </div>
              </div>
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="__new__" className="py-2 text-muted-foreground">
                  <div className="flex items-center gap-2.5 w-full">
                    <div className="flex items-center justify-center w-[22px] h-[22px] rounded bg-muted">
                      <Plus className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-semibold">{t("card.profile.create")}</span>
                  </div>
                </SelectItem>
              {profiles.map((profile) => (
                <SelectItem key={profile.id} value={profile.id} className="py-2">
                  <div className="flex items-center gap-2.5 w-full">
                    <BlockIcon profile={profile} size={22} />
                    <div className="flex flex-col items-start">
                      <span className="text-sm font-semibold leading-tight">
                        {profile.name}
                      </span>
                      <span className="text-xs text-muted-foreground/60 leading-tight">
                        {profile.selectedVersion || t("card.version.noVersions")}
                      </span>
                    </div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="text-sm text-muted-foreground">{t("card.profile.selectProfile")}</span>
        )}
      </div>

      <div className="flex-1 flex justify-center">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className="h-14 px-16 font-tiny5 text-[1.75rem] tracking-wide text-white bg-[#46a23f] hover:bg-[#5cb85c] active:bg-[#3d8b37] disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 shadow-[0_6px_0_0_#2d7a28] hover:shadow-[0_6px_0_0_#3d8b37] active:shadow-[0_2px_0_0_#2d7a28] active:translate-y-1 -mt-8 flex items-center justify-center"
              style={{ borderRadius: 0 }}
              onClick={launch}
              disabled={!canLaunch}
            >
              {isLaunching ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                "JUGAR"
              )}
            </button>
          </TooltipTrigger>
          {!canLaunch && disabledReason && (
            <TooltipContent>
              <p>{disabledReason}</p>
            </TooltipContent>
          )}
        </Tooltip>
      </div>

      <div className="w-64 flex justify-end">
        <Button
          variant="outline"
          className="w-full max-w-[220px]"
          onClick={scrollToSettings}
        >
          {t("app.editProfiles")}
        </Button>
      </div>
    </div>
  );
}
