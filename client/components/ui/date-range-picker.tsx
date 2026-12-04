import * as React from "react"
import { format, startOfDay } from "date-fns"
import { Calendar as CalendarIcon, X } from "lucide-react"
import { DateRange } from "react-day-picker"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

interface DateRangePickerProps {
  className?: string
  date?: DateRange | undefined
  onDateChange?: (date: DateRange | undefined) => void
}

export function DateRangePicker({
  className,
  date,
  onDateChange,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false)

  return (
    <div className={cn("grid gap-2", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id="date"
            variant={"outline"}
            className={cn(
              "w-full justify-start text-left font-normal h-10 bg-muted dark:bg-card border-border dark:border-border hover:bg-muted dark:hover:bg-muted focus:ring-2 focus:ring-primary focus:ring-offset-0 transition-all duration-200",
              !date && "text-muted-foreground dark:text-muted-foreground"
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4 text-primary" />
            {date?.from ? (
              date.to ? (
                <span className="text-foreground">
                  {format(date.from, "LLL dd, y")} -{" "}
                  {format(date.to, "LLL dd, y")}
                </span>
              ) : (
                <span className="text-foreground">{format(date.from, "LLL dd, y")}</span>
              )
            ) : (
              <span className="text-muted-foreground dark:text-muted-foreground">Pick a date range</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0 bg-card border-border dark:border-border shadow-xl shadow-primary/10" align="start">
          <div className="bg-primary px-4 py-3 rounded-t-lg">
            <p className="text-white font-semibold">Select Date Range</p>
            <p className="text-primary-foreground text-sm">Choose the start and end dates</p>
          </div>
          <Calendar
            initialFocus
            mode="range"
            defaultMonth={date?.from ?? new Date()}
            selected={
              date?.from
                ? {
                    from: startOfDay(date.from),
                    to: date.to ? startOfDay(date.to) : undefined,
                  }
                : undefined
            }
            onSelect={onDateChange}
            numberOfMonths={2}
            className="rounded-b-lg"
          />
          <div className="p-3 border-t border-border dark:border-border flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
              className="text-muted-foreground hover:bg-muted dark:hover:bg-card"
            >
              Close
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
