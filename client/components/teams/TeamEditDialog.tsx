import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Team } from "@shared/api";
import { Building, Compass, FileText, Loader2, Megaphone, Palette, ShieldCheck, Terminal, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Terminal,
  Compass,
  Megaphone,
  Shield: ShieldCheck,
  Building,
  Users,
};

const COLOR_MAP: Record<string, string> = {
  blue: "from-primary to-blue-400",
  purple: "from-violet-500 to-indigo-400",
  green: "from-emerald-500 to-green-400",
  red: "from-rose-500 to-orange-400",
  amber: "from-amber-500 to-yellow-400",
  slate: "from-muted-foreground/80 to-muted-foreground/50",
};

export interface TeamFormValues {
  name: string;
  description: string;
  icon: string;
  color: string;
}

interface TeamEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  team?: Team | null;
  title?: string;
  description?: string;
  isPending?: boolean;
  onSubmit: (values: TeamFormValues) => void | Promise<void>;
}

export function TeamEditDialog({
  open,
  onOpenChange,
  team,
  title = "Edit team",
  description = "Update team name, description, and appearance.",
  isPending = false,
  onSubmit,
}: TeamEditDialogProps) {
  const [values, setValues] = useState<TeamFormValues>({
    name: "",
    description: "",
    icon: "Building",
    color: "blue",
  });

  useEffect(() => {
    if (open && team) {
      setValues({
        name: team.name,
        description: team.description || "",
        icon: team.icon || "Building",
        color: team.color || "blue",
      });
    }
  }, [open, team]);

  const PreviewIcon = ICON_MAP[values.icon] || Building;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden border-border/40 p-0 sm:max-w-[560px]">
        <DialogHeader className="border-b border-border/40 p-6 text-left">
          <div className="flex items-start gap-4">
            <div
              className={cn(
                "flex size-12 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-sm",
                COLOR_MAP[values.color] || COLOR_MAP.blue
              )}
            >
              <PreviewIcon className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-extrabold">{title}</DialogTitle>
              <DialogDescription className="mt-1">{description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 p-6">
          <div className="space-y-2">
            <Label htmlFor="edit-team-name">Team name</Label>
            <Input
              id="edit-team-name"
              value={values.name}
              onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
              placeholder="e.g. Engineering"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-team-description">Description</Label>
            <Input
              id="edit-team-description"
              value={values.description}
              onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
              placeholder="What does this team do?"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Palette className="size-3.5" /> Icon
              </Label>
              <Select value={values.icon} onValueChange={(icon) => setValues((v) => ({ ...v, icon }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Terminal">Terminal</SelectItem>
                  <SelectItem value="Compass">Compass</SelectItem>
                  <SelectItem value="Megaphone">Megaphone</SelectItem>
                  <SelectItem value="Shield">Compliance</SelectItem>
                  <SelectItem value="Building">Corporate</SelectItem>
                  <SelectItem value="Users">Social</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <FileText className="size-3.5" /> Color
              </Label>
              <Select value={values.color} onValueChange={(color) => setValues((v) => ({ ...v, color }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="blue">Blue</SelectItem>
                  <SelectItem value="purple">Purple</SelectItem>
                  <SelectItem value="green">Green</SelectItem>
                  <SelectItem value="red">Red</SelectItem>
                  <SelectItem value="amber">Amber</SelectItem>
                  <SelectItem value="slate">Slate</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <DialogFooter className="border-t border-border/40 bg-muted/20 px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button
            onClick={() => void onSubmit(values)}
            disabled={isPending || !values.name.trim()}
          >
            {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
