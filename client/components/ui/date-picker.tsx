import * as React from "react";
import { format, isBefore, isValid, parse, parseISO, startOfDay } from "date-fns";
import { Calendar as CalendarIcon, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface DatePickerProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  id?: string;
  name?: string;
  disablePastDates?: boolean;
}

/** Accept yyyy-MM-dd or ISO datetime; return a valid Date or undefined. */
function parseDateValue(value: string | undefined): Date | undefined {
  if (!value?.trim()) return undefined;

  const trimmed = value.trim();
  const asDay = parse(trimmed, "yyyy-MM-dd", new Date());
  if (isValid(asDay) && trimmed.length === 10) return asDay;

  const asIso = parseISO(trimmed);
  if (isValid(asIso)) return asIso;

  const asNative = new Date(trimmed);
  if (isValid(asNative)) return asNative;

  return undefined;
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Select date",
  className,
  id,
  name,
  disablePastDates = false,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const { toast } = useToast();

  const date = parseDateValue(value);

  const handleSelect = (selectedDate: Date | undefined) => {
    if (selectedDate && isValid(selectedDate)) {
      if (disablePastDates && isBefore(startOfDay(selectedDate), startOfDay(new Date()))) {
        toast({
          title: "Invalid date",
          description: "You can't select past dates.",
          variant: "destructive",
        });
        return;
      }
      onChange?.(format(selectedDate, "yyyy-MM-dd"));
    }
    setOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange?.("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          name={name}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "w-full justify-between text-left font-normal h-10",
            "bg-muted dark:bg-card border-border dark:border-border",
            "hover:bg-muted dark:hover:bg-muted",
            "focus:ring-2 focus:ring-primary focus:ring-offset-0",
            "transition-all duration-200",
            !value && "text-muted-foreground dark:text-muted-foreground",
            className
          )}
        >
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-primary" />
            <span
              className={cn(
                date ? "text-foreground" : "text-muted-foreground dark:text-muted-foreground"
              )}
            >
              {date ? format(date, "PPP") : placeholder}
            </span>
          </div>
          {value && (
            <X
              className="h-4 w-4 text-muted-foreground hover:text-red-500 transition-colors"
              onClick={handleClear}
            />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-0 bg-card border-border dark:border-border shadow-xl shadow-primary/10 rounded-lg"
        align="start"
        side="bottom"
        avoidCollisions
        collisionPadding={16}
        sideOffset={6}
      >
        <Calendar
          mode="single"
          selected={date}
          onSelect={handleSelect}
          disabled={disablePastDates ? { before: startOfDay(new Date()) } : undefined}
          initialFocus
          className="rounded-lg"
        />
        <div className="px-3 py-1.5 border-t border-border dark:border-border flex justify-between items-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleSelect(new Date())}
            className="text-primary dark:text-primary hover:bg-primary/10 dark:hover:bg-primary/10 h-7 text-sm px-2"
          >
            Today
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setOpen(false)}
            className="text-muted-foreground hover:text-muted-foreground hover:bg-muted dark:hover:bg-card h-7 text-sm px-2"
          >
            Close
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

DatePicker.displayName = "DatePicker";
