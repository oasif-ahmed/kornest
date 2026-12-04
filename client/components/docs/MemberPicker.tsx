import * as React from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTeamMembers } from "@/hooks/useTeam";
import { useAuth } from "@/hooks/useAuth";

interface MemberPickerProps {
  selectedMemberIds: string[];
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  placeholder?: string;
}

export function MemberPicker({
  selectedMemberIds,
  onSelect,
  onRemove,
  placeholder = "Select team members...",
}: MemberPickerProps) {
  const { user } = useAuth();
  const { data: members = [], isLoading } = useTeamMembers(user?.id);
  const [open, setOpen] = React.useState(false);

  const availableMembers = React.useMemo(() => {
    return members.filter((m) => !selectedMemberIds.includes(m.id) && m.id !== user?.id);
  }, [members, selectedMemberIds, user?.id]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-10 w-full justify-between border-border/60 bg-muted/30 text-sm transition-colors hover:bg-muted/50"
        >
          <span className="flex items-center gap-2 truncate">
            <Search size={14} className="text-muted-foreground" />
            {placeholder}
          </span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search members..." className="h-10 text-sm" />
          <CommandList className="max-h-60 overflow-y-auto">
            <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">
              No members found.
            </CommandEmpty>
            <CommandGroup>
              {availableMembers.map((member) => (
                <CommandItem
                  key={member.id}
                  value={`${member.firstName} ${member.lastName} ${member.email}`}
                  onSelect={() => {
                    onSelect(member.id);
                    setOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 px-2 py-2 text-sm"
                >
                  <div className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-sm font-bold uppercase text-primary">
                    {member.firstName[0]}
                    {member.lastName[0]}
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">
                      {member.firstName} {member.lastName}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">
                      {member.email}
                    </span>
                  </div>
                  <Check
                    className={cn(
                      "ml-auto size-3",
                      selectedMemberIds.includes(member.id) ? "opacity-100" : "opacity-0"
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
