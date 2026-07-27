import { useState } from "react";
import { useTranslation } from "react-i18next";
import { User, Plus, Pencil, Trash2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { useLauncherStore } from "@/store/launcher-store";

export function ProfileCard() {
  const { t } = useTranslation();
  const username = useLauncherStore((s) => s.username);
  const setUsername = useLauncherStore((s) => s.setUsername);
  const profiles = useLauncherStore((s) => s.profiles);
  const activeProfileId = useLauncherStore((s) => s.activeProfileId);
  const renameProfile = useLauncherStore((s) => s.renameProfile);
  const createProfile = useLauncherStore((s) => s.createProfile);
  const deleteProfile = useLauncherStore((s) => s.deleteProfile);

  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createValue, setCreateValue] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleRename = () => {
    if (renameValue.trim() && activeProfileId) {
      renameProfile(activeProfileId, renameValue.trim());
      setRenameOpen(false);
    }
  };

  const handleCreate = () => {
    if (createValue.trim()) {
      createProfile(createValue.trim());
      setCreateOpen(false);
      setCreateValue("");
    }
  };

  const handleDelete = () => {
    if (activeProfileId) {
      deleteProfile(activeProfileId);
      setDeleteOpen(false);
    }
  };

  return (
    <>
      <Card id="profile">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            {t("card.profile.title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Current profile info */}
          <div className="flex items-center justify-between rounded-md border p-3">
            <div className="flex flex-col">
              <span className="text-xs text-muted-foreground">{t("card.profile.currentProfile")}</span>
              <span className="text-sm font-medium">{activeProfile?.name || "—"}</span>
            </div>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => {
                  setRenameValue(activeProfile?.name || "");
                  setRenameOpen(true);
                }}
                title={t("card.profile.rename")}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              {profiles.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:text-destructive"
                  onClick={() => setDeleteOpen(true)}
                  title={t("card.profile.delete")}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Username */}
          <div className="space-y-1">
            <Label htmlFor="username">{t("common.username")}</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t("card.profile.usernamePlaceholder")}
            />
          </div>

          {/* Create new profile */}
          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={() => {
              setCreateValue("");
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t("card.profile.create")}
          </Button>
        </CardContent>
      </Card>

      {/* Rename dialog */}
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("card.profile.rename")}</DialogTitle>
          </DialogHeader>
          <Input
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            placeholder={t("card.profile.profileNamePlaceholder")}
            onKeyDown={(e) => e.key === "Enter" && handleRename()}
            autoFocus
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("common.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleRename} disabled={!renameValue.trim()}>
              {t("card.profile.rename")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("card.profile.create")}</DialogTitle>
          </DialogHeader>
          <Input
            value={createValue}
            onChange={(e) => setCreateValue(e.target.value)}
            placeholder={t("card.profile.profileNamePlaceholder")}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            autoFocus
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("common.cancel")}</Button>
            </DialogClose>
            <Button onClick={handleCreate} disabled={!createValue.trim()}>
              {t("card.profile.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("card.profile.confirmDeleteTitle")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("card.profile.confirmDeleteDescription", { name: activeProfile?.name })}
          </p>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{t("common.cancel")}</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete}>
              {t("card.profile.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
