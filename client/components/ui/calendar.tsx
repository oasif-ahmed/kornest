import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3 relative", className)}
      classNames={{
        months: "flex flex-col sm:flex-row gap-4 relative justify-center",
        month: "space-y-4 w-fit",
        month_caption: "flex justify-center pt-1 items-center relative h-8",
        caption_label: "text-sm font-semibold text-foreground",
        nav: "flex items-center absolute right-2 top-2 gap-2",
        button_previous: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-transparent p-0 rounded-lg border border-border dark:border-border hover:bg-gradient-to-r hover:from-primary hover:to-primary hover:text-white hover:border-transparent transition-all z-10"
        ),
        button_next: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-transparent p-0 rounded-lg border border-border dark:border-border hover:bg-gradient-to-r hover:from-primary hover:to-primary hover:text-white hover:border-transparent transition-all z-10"
        ),
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday:
          "text-primary dark:text-primary rounded-lg h-8 w-8 font-semibold text-[0.65rem] uppercase flex items-center justify-center",
        weeks: "w-full",
        week: "flex w-full mt-1 justify-between",
        day: "h-8 w-8 text-center text-sm p-0 relative overflow-visible [&:has([aria-selected].day-range-end)]:rounded-r-lg [&:has([aria-selected].day-outside)]:bg-primary/20 [&:has([aria-selected])]:bg-gradient-to-r [&:has([aria-selected])]:from-primary/20 [&:has([aria-selected])]:to-primary/20 first:[&:has([aria-selected])]:rounded-l-lg last:[&:has([aria-selected])]:rounded-r-lg focus-within:relative focus-within:z-20",
        day_button: cn(
          "flex h-8 w-8 items-center justify-center p-0 font-medium rounded-lg transition-all duration-200 text-muted-foreground dark:text-muted-foreground aria-selected:opacity-100 outline-none cursor-pointer",
          "hover:bg-gradient-to-br hover:from-primary/5 hover:to-primary/10 hover:text-primary hover:shadow-md hover:shadow-primary/20 hover:scale-110",
          "dark:hover:from-primary/10 dark:hover:to-primary/20 dark:hover:text-primary",
          "focus:bg-primary/10 focus:text-primary dark:focus:bg-primary/10 dark:focus:text-primary",
        ),
        range_end: "day-range-end",
        selected:
          "bg-primary text-white hover:from-primary/90 hover:to-primary/90 focus:bg-primary/90 shadow-lg shadow-primary/30",
        today: "bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary font-semibold ring-1.5 ring-primary/40",
        outside:
          "day-outside text-muted-foreground dark:text-muted-foreground opacity-50 aria-selected:bg-primary/10 aria-selected:text-muted-foreground aria-selected:opacity-30",
        disabled: "text-muted-foreground dark:text-muted-foreground opacity-50",
        range_middle:
          "aria-selected:bg-gradient-to-r aria-selected:from-primary/20 aria-selected:to-primary/20 aria-selected:text-foreground dark:aria-selected:text-white",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: (props) => {
          if (props.orientation === "left") {
            return <ChevronLeft className="h-4 w-4" />;
          }
          return <ChevronRight className="h-4 w-4" />;
        },
      }}
      {...props}
    />
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
