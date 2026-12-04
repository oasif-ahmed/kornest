import * as React from "react";
import { format, parse, setHours, setMinutes } from "date-fns";
import { Calendar as CalendarIcon, Clock, X, ChevronUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface DateTimePickerProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  id?: string;
  name?: string;
}

export function DateTimePicker({
  value,
  onChange,
  placeholder = "Select date and time",
  className,
  id,
  name,
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false);
  const [hours, setHoursState] = React.useState(12);
  const [minutes, setMinutesState] = React.useState(0);
  
  const date = value ? new Date(value) : undefined;

  React.useEffect(() => {
    if (date) {
      setHoursState(date.getHours());
      setMinutesState(date.getMinutes());
    }
  }, [value]);

  const handleDateSelect = (selectedDate: Date | undefined) => {
    if (selectedDate) {
      const newDate = setMinutes(setHours(selectedDate, hours), minutes);
      onChange?.(newDate.toISOString().slice(0, 16));
    }
  };

  const handleTimeChange = (type: "hours" | "minutes", delta: number) => {
    if (type === "hours") {
      const newHours = (hours + delta + 24) % 24;
      setHoursState(newHours);
      if (date) {
        const newDate = setHours(date, newHours);
        onChange?.(newDate.toISOString().slice(0, 16));
      }
    } else {
      const newMinutes = (minutes + delta + 60) % 60;
      setMinutesState(newMinutes);
      if (date) {
        const newDate = setMinutes(date, newMinutes);
        onChange?.(newDate.toISOString().slice(0, 16));
      }
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange?.("");
  };

  const formatDisplayTime = () => {
    if (!date) return placeholder;
    return format(date, "PPP 'at' HH:mm");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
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
          <div className="flex items-center gap-2 flex-1 overflow-hidden">
            <CalendarIcon className="h-4 w-4 text-primary flex-shrink-0" />
            <span className={cn(
              "truncate",
              value ? "text-foreground" : "text-muted-foreground dark:text-muted-foreground"
            )}>
              {formatDisplayTime()}
            </span>
          </div>
          {value && (
            <X 
              className="h-4 w-4 text-muted-foreground hover:text-red-500 transition-colors flex-shrink-0" 
              onClick={handleClear}
            />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-auto p-0 bg-card border-border dark:border-border shadow-xl shadow-primary/10" 
        align="start"
      >
        <div className="bg-primary px-4 py-3 rounded-t-lg">
          <p className="text-white font-semibold">Select Date & Time</p>
          <p className="text-primary-foreground text-sm">Choose date and time for your event</p>
        </div>
        
        <div className="flex">
          {/* Calendar */}
          <Calendar
            mode="single"
            selected={date}
            onSelect={handleDateSelect}
            initialFocus
            className="border-r border-border dark:border-border"
          />
          
          {/* Time Picker */}
          <div className="p-4 flex flex-col items-center justify-center min-w-[120px] bg-muted dark:bg-card/50">
            <div className="flex items-center gap-2 mb-2 text-primary">
              <Clock size={16} />
              <span className="text-sm font-medium">Time</span>
            </div>
            
            <div className="flex items-center gap-1">
              {/* Hours */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => handleTimeChange("hours", 1)}
                  className="p-1 hover:bg-muted dark:hover:bg-muted rounded transition-colors"
                  title="Increase hour"
                >
                  <ChevronUp size={18} className="text-muted-foreground" />
                </button>
                <div className="w-12 h-12 flex items-center justify-center bg-gradient-to-br from-primary to-primary text-white text-xl font-bold rounded-lg shadow-lg shadow-primary/25">
                  {hours.toString().padStart(2, "0")}
                </div>
                <button
                  type="button"
                  onClick={() => handleTimeChange("hours", -1)}
                  className="p-1 hover:bg-muted dark:hover:bg-muted rounded transition-colors"
                  title="Decrease hour"
                >
                  <ChevronDown size={18} className="text-muted-foreground" />
                </button>
              </div>
              
              <span className="text-2xl font-bold text-muted-foreground dark:text-muted-foreground">:</span>
              
              {/* Minutes */}
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => handleTimeChange("minutes", 5)}
                  className="p-1 hover:bg-muted dark:hover:bg-muted rounded transition-colors"
                  title="Increase minutes"
                >
                  <ChevronUp size={18} className="text-muted-foreground" />
                </button>
                <div className="w-12 h-12 flex items-center justify-center bg-gradient-to-br from-primary to-primary text-white text-xl font-bold rounded-lg shadow-lg shadow-primary/25">
                  {minutes.toString().padStart(2, "0")}
                </div>
                <button
                  type="button"
                  onClick={() => handleTimeChange("minutes", -5)}
                  className="p-1 hover:bg-muted dark:hover:bg-muted rounded transition-colors"
                  title="Decrease minutes"
                >
                  <ChevronDown size={18} className="text-muted-foreground" />
                </button>
              </div>
            </div>
            
            {/* Quick Time Presets */}
            <div className="grid grid-cols-2 gap-1 mt-4 w-full">
              {[
                { label: "9:00", h: 9, m: 0 },
                { label: "12:00", h: 12, m: 0 },
                { label: "14:00", h: 14, m: 0 },
                { label: "18:00", h: 18, m: 0 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setHoursState(preset.h);
                    setMinutesState(preset.m);
                    if (date) {
                      const newDate = setMinutes(setHours(date, preset.h), preset.m);
                      onChange?.(newDate.toISOString().slice(0, 16));
                    }
                  }}
                  className="px-2 py-1 text-sm text-muted-foreground dark:text-muted-foreground hover:bg-primary/10 dark:hover:bg-primary/10 hover:text-primary dark:hover:text-primary rounded transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        
        <div className="p-3 border-t border-border dark:border-border flex justify-between items-center bg-muted dark:bg-card/50 rounded-b-lg">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => {
              const now = new Date();
              setHoursState(now.getHours());
              setMinutesState(now.getMinutes());
              handleDateSelect(now);
            }}
            className="text-primary dark:text-primary hover:bg-primary/10 dark:hover:bg-primary/10"
          >
            Now
          </Button>
          <Button 
            size="sm" 
            onClick={() => setOpen(false)}
            className="bg-primary hover:bg-primary/90 text-white"
          >
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

DateTimePicker.displayName = "DateTimePicker";
