import React, { useState } from "react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogClose
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Calendar as CalendarIcon, Flag, X } from "lucide-react";
import { useMembers } from "@/hooks/useMembers";
import { useAddMilestone, useUpdateMilestone } from "@/hooks/useProjects";
import { Milestone } from "@shared/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface MilestoneModalProps {
  projectId: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  milestone?: Milestone;
}

const toInputDateFormat = (dateStr: string) => {
  if (!dateStr) return "";
  
  // If already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  
  // Try parsing
  const parsed = Date.parse(dateStr);
  if (!isNaN(parsed)) {
    const d = new Date(parsed);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  // Handle numbers like "16"
  if (/^\d+$/.test(dateStr)) {
    const dayNum = parseInt(dateStr, 10);
    if (dayNum >= 1 && dayNum <= 31) {
      const d = new Date();
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(dayNum).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }
  
  return "";
};

export function MilestoneModal({ projectId, isOpen, onOpenChange, milestone }: MilestoneModalProps) {
  const [title, setTitle] = useState(milestone?.title || "");
  const [description, setDescription] = useState(milestone?.description || "");
  const [date, setDate] = useState(toInputDateFormat(milestone?.date || ""));
  const [assigneeId, setAssigneeId] = useState(milestone?.assignee || "");
 
  React.useEffect(() => {
    if (isOpen) {
      setTitle(milestone?.title || "");
      setDescription(milestone?.description || "");
      setDate(toInputDateFormat(milestone?.date || ""));
      setAssigneeId(milestone?.assignee || "");
    }
  }, [isOpen, milestone]);

  const { data: members } = useMembers();
  const addMilestone = useAddMilestone();
  const updateMilestone = useUpdateMilestone();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !date) {
      toast.error("Please fill in the title and date");
      return;
    }

    try {
      if (milestone) {
        await updateMilestone.mutateAsync({
          projectId,
          milestoneId: milestone.id,
          title,
          description,
          date,
          assigneeId: assigneeId || undefined
        });
        toast.success("Milestone updated successfully");
      } else {
        await addMilestone.mutateAsync({
          projectId,
          title,
          description,
          date,
          assigneeId: assigneeId || undefined
        });
        toast.success("Milestone created successfully");
      }
      onOpenChange(false);
      resetForm();
    } catch (error) {
      toast.error(milestone ? "Failed to update milestone" : "Failed to create milestone");
    }
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setDate("");
    setAssigneeId("");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden border-none shadow-2xl">
        <DialogHeader className="p-6 bg-muted/50 dark:bg-background/50 border-b border-border dark:border-border">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-bold text-foreground">
              {milestone ? "Edit Milestone" : "Add Milestone"}
            </DialogTitle>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="title" className="text-sm font-bold text-foreground dark:text-muted-foreground">Milestone Title</Label>
            <div className="relative">
              <Flag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="title"
                placeholder="e.g. Beta Release & Testing"
                className="pl-10 h-11 bg-card border-border dark:border-border focus:ring-primary focus:border-primary"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description" className="text-sm font-bold text-foreground dark:text-muted-foreground">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe the goal or deliverable for this milestone..."
              className="min-h-[100px] bg-card border-border dark:border-border focus:ring-primary focus:border-primary"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date" className="text-sm font-bold text-foreground dark:text-muted-foreground">Target Date</Label>
              <div className="relative">
                <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="date"
                  type="date"
                  className="pl-10 pr-4 h-11 bg-card border-border dark:border-border focus:ring-primary focus:border-primary w-full text-foreground dark:[color-scheme:dark] cursor-pointer"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="assignee" className="text-sm font-bold text-foreground dark:text-muted-foreground">Lead / Assignee</Label>
              <Select value={assigneeId} onValueChange={setAssigneeId}>
                <SelectTrigger id="assignee" className="h-11 bg-card border-border dark:border-border">
                  <SelectValue placeholder="Select Lead" />
                </SelectTrigger>
                <SelectContent className="border-border dark:border-border">
                  {members?.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      <div className="flex items-center gap-2">
                        <Avatar className="w-6 h-6">
                          <AvatarImage src={member.avatarUrl} />
                          <AvatarFallback className="text-[10px] bg-muted text-muted-foreground">
                            {member.firstName[0]}{member.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium">{member.firstName} {member.lastName}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border dark:border-border mt-6 -mx-6 px-6 bg-muted/50 dark:bg-background/50 py-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              className="px-6 border-border dark:border-border"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              className="px-6 bg-primary hover:bg-primary text-white font-bold"
              disabled={addMilestone.isPending || updateMilestone.isPending}
            >
              {addMilestone.isPending || updateMilestone.isPending ? (milestone ? "Updating..." : "Creating...") : (milestone ? "Update Milestone" : "Create Milestone")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
