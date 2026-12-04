import React, { useState, useMemo } from "react";
import { DashboardPanel } from "./DashboardPanel";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  Video,
  Clock,
  CheckSquare2,
  CalendarDays,
  ArrowRight,
  Megaphone,
  User,
} from "lucide-react";
import {
  format,
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  startOfWeek,
  endOfWeek,
  isSameDay,
  isSameMonth,
} from "date-fns";
import { useNavigate } from "react-router-dom";
import { useNotices } from "@/hooks/useNotices";
import { motion, AnimatePresence } from "framer-motion";
import { Task, Sprint } from "@/hooks/useTasks";
import { cn } from "@/lib/utils";

interface ProjectScheduleCalendarProps {
  meetings: any[];
  tasks: Task[];
  sprints: Sprint[];
}

export default function ProjectScheduleCalendar({ meetings, tasks, sprints }: ProjectScheduleCalendarProps) {
  const navigate = useNavigate();

  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [activeModalEvent, setActiveModalEvent] = useState<any | null>(null);

  const { data: notices = [] } = useNotices({ paginated: false, limit: 100 });

  const handlePrev = () => {
    if (viewMode === "month") {
      setCurrentDate((prev) => subMonths(prev, 1));
    } else {
      setCurrentDate((prev) => subWeeks(prev, 1));
    }
  };

  const handleNext = () => {
    if (viewMode === "month") {
      setCurrentDate((prev) => addMonths(prev, 1));
    } else {
      setCurrentDate((prev) => addWeeks(prev, 1));
    }
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  };

  const days = useMemo(() => {
    if (viewMode === "month") {
      const monthStart = startOfMonth(currentDate);
      const monthEnd = endOfMonth(monthStart);
      const gridStart = startOfWeek(monthStart);
      const gridEnd = endOfWeek(monthEnd);
      return eachDayOfInterval({ start: gridStart, end: gridEnd });
    } else {
      const weekStart = startOfWeek(currentDate);
      const weekEnd = endOfWeek(weekStart);
      return eachDayOfInterval({ start: weekStart, end: weekEnd });
    }
  }, [currentDate, viewMode]);

  const events = useMemo(() => {
    const list: any[] = [];

    meetings.forEach((meeting) => {
      if (meeting.startTime) {
        list.push({
          id: `meeting-${meeting.id}`,
          type: "meeting",
          title: meeting.title,
          date: new Date(meeting.startTime),
          endDate: meeting.endTime ? new Date(meeting.endTime) : null,
          color: "violet",
          raw: meeting,
        });
      }
    });

    notices.forEach((notice) => {
      if (notice.publishedAt && notice.status === "published") {
        list.push({
          id: `notice-${notice.id}`,
          type: "notice",
          title: notice.title,
          date: new Date(notice.publishedAt),
          color: "amber",
          raw: notice,
        });
      }
    });

    tasks.forEach((task) => {
      if (task.dueDate) {
        list.push({
          id: `task-${task.id}`,
          type: "task",
          title: task.title,
          date: new Date(task.dueDate),
          color: "cyan",
          raw: task,
        });
      }
    });

    sprints.forEach((sprint) => {
      if (sprint.startDate) {
        list.push({
          id: `sprint-start-${sprint.id}`,
          type: "sprint",
          title: `Sprint Start: ${sprint.name}`,
          date: new Date(sprint.startDate),
          color: "emerald",
          raw: sprint,
        });
      }
      if (sprint.endDate) {
        list.push({
          id: `sprint-end-${sprint.id}`,
          type: "sprint",
          title: `Sprint End: ${sprint.name}`,
          date: new Date(sprint.endDate),
          color: "emerald",
          raw: sprint,
        });
      }
    });

    return list;
  }, [meetings, notices, tasks, sprints]);

  const selectedDayEvents = useMemo(() => {
    return events.filter((evt) => isSameDay(evt.date, selectedDate));
  }, [events, selectedDate]);

  const getDayEvents = (day: Date) => {
    return events.filter((evt) => isSameDay(evt.date, day));
  };

  const weekdays = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

  const getPillStyles = (color: string) => {
    switch (color) {
      case "violet":
        return "border-l-2 border-violet-500 bg-violet-500/10 text-violet-700 hover:bg-violet-500/15 dark:text-violet-300";
      case "cyan":
        return "border-l-2 border-primary bg-primary/10 text-primary hover:bg-primary/15";
      case "amber":
        return "border-l-2 border-amber-500 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300";
      case "emerald":
        return "border-l-2 border-emerald-500 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300";
      default:
        return "border-l-2 border-border bg-muted text-muted-foreground";
    }
  };

  const getEventDotColor = (color: string) => {
    switch (color) {
      case "violet":
        return "bg-violet-500";
      case "cyan":
        return "bg-primary";
      case "amber":
        return "bg-amber-500";
      case "emerald":
        return "bg-emerald-500";
      default:
        return "bg-muted-foreground";
    }
  };

  const getEventTypeIconClass = (type: string) => {
    switch (type) {
      case "meeting":
        return "bg-violet-500/10 text-violet-600 dark:text-violet-400";
      case "task":
        return "bg-primary/10 text-primary";
      case "notice":
        return "bg-amber-500/10 text-amber-600 dark:text-amber-400";
      default:
        return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    }
  };

  const getModalAccentBar = (type: string) => {
    switch (type) {
      case "meeting":
        return "bg-violet-500";
      case "task":
        return "bg-primary";
      case "notice":
        return "bg-amber-500";
      default:
        return "bg-emerald-500";
    }
  };

  return (
    <DashboardPanel accent="primary" padding="lg" className="space-y-4 sm:space-y-5">
      {/* Calendar Header — mobile */}
      <div className="space-y-3 md:hidden">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-primary">
            <CalendarDays className="size-3.5 shrink-0" />
            Schedule
          </div>
          <h2 className="text-lg font-extrabold tracking-tight text-foreground">Project calendar</h2>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={handlePrev}
            className="size-9 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Previous"
          >
            <ChevronLeft className="size-5" />
          </Button>

          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-base font-bold text-foreground">
              {viewMode === "month"
                ? format(currentDate, "MMMM yyyy")
                : `Week of ${format(startOfWeek(currentDate), "MMM d")}`}
            </p>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleNext}
            className="size-9 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Next"
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            onClick={handleToday}
            variant="outline"
            size="sm"
            className="h-8 rounded-full border-border/60 bg-card px-4 text-xs font-bold text-foreground"
          >
            Today
          </Button>

          <div className="flex items-center rounded-full border border-border/40 bg-muted/40 p-0.5">
            <Button
              onClick={() => setViewMode("month")}
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 rounded-full px-3 text-xs font-bold transition-all",
                viewMode === "month"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Month
            </Button>
            <Button
              onClick={() => setViewMode("week")}
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 rounded-full px-3 text-xs font-bold transition-all",
                viewMode === "week"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Week
            </Button>
          </div>
        </div>
      </div>

      {/* Calendar Header — tablet/desktop */}
      <div className="hidden flex-col items-start justify-between gap-3 sm:gap-4 md:flex md:flex-row md:items-center">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-primary sm:mb-2 sm:text-sm">
            <CalendarDays className="size-3.5 shrink-0 sm:size-4" />
            Schedule
          </div>
          <h2 className="text-lg font-extrabold tracking-tight text-foreground sm:text-xl">Project calendar</h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{format(currentDate, "MMMM yyyy")}</p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
          <Button
            onClick={handleToday}
            variant="outline"
            size="sm"
            className="h-8 rounded-lg border-border/60 bg-card px-2.5 text-xs font-bold text-foreground sm:h-9 sm:px-3 sm:text-sm"
          >
            Today
          </Button>

          <div className="flex min-w-0 flex-1 items-center rounded-lg border border-border/40 bg-muted/40 p-0.5 sm:flex-none">
            <Button
              variant="ghost"
              size="icon"
              onClick={handlePrev}
              className="size-7 shrink-0 rounded-lg text-muted-foreground hover:bg-card hover:text-foreground hover:shadow-sm"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="min-w-0 flex-1 truncate px-1.5 text-center text-xs font-bold text-foreground sm:min-w-[100px] sm:flex-none sm:px-3 sm:text-sm">
              {viewMode === "month" ? (
                format(currentDate, "MMM yyyy")
              ) : (
                <>
                  <span className="sm:hidden">{format(startOfWeek(currentDate), "MMM d")}</span>
                  <span className="hidden sm:inline">
                    Week of {format(startOfWeek(currentDate), "MMM d")}
                  </span>
                </>
              )}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleNext}
              className="size-7 shrink-0 rounded-lg text-muted-foreground hover:bg-card hover:text-foreground hover:shadow-sm"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <div className="flex items-center rounded-lg border border-border/40 bg-muted/40 p-0.5">
            <Button
              onClick={() => setViewMode("month")}
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 rounded-lg px-2 text-xs font-bold transition-all sm:px-3 sm:text-sm",
                viewMode === "month"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Month
            </Button>
            <Button
              onClick={() => setViewMode("week")}
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 rounded-lg px-2 text-xs font-bold transition-all sm:px-3 sm:text-sm",
                viewMode === "week"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Week
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:gap-5 lg:grid-cols-[1fr_280px] lg:gap-6">
        <div className="min-w-0 space-y-3 sm:space-y-4">
      {/* Weekday Labels */}
      <div className="grid grid-cols-7 border-b border-border/40 pb-2 text-center md:gap-2 md:pb-2">
        {weekdays.map((day) => (
          <div
            key={day}
            className="py-1 text-[11px] font-semibold uppercase text-muted-foreground md:text-xs lg:text-sm lg:tracking-wider"
          >
            <span className="md:hidden">{day.slice(0, 1)}</span>
            <span className="hidden md:inline">{day.slice(0, 3)}</span>
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 md:gap-1 lg:gap-2">
        {days.map((day, idx) => {
          const dayEvents = getDayEvents(day);
          const isSelected = isSameDay(day, selectedDate);
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isToday = isSameDay(day, new Date());

          return (
            <motion.div
              key={idx}
              whileHover={{ scale: 1.01 }}
              onClick={() => setSelectedDate(day)}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-0.5 py-1.5 transition-colors md:min-h-[72px] md:items-stretch md:justify-start md:rounded-lg md:border md:p-2 lg:min-h-[88px]",
                isCurrentMonth ? "text-foreground md:border-border/40 md:bg-card" : "text-muted-foreground/40 md:border-transparent md:bg-muted/20 md:text-muted-foreground/50",
                isToday && "md:border-primary/20 md:bg-primary/5",
                isSelected && "md:border-primary/30 md:bg-primary/5 md:ring-2 md:ring-primary md:ring-inset",
                !isSelected && "md:hover:bg-muted/40"
              )}
            >
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-full text-sm font-semibold md:size-6 md:rounded-lg md:text-sm lg:size-7",
                  isToday && "bg-primary text-primary-foreground shadow-sm shadow-primary/20",
                  isSelected && !isToday && "bg-primary/10 text-primary ring-2 ring-primary/30 md:bg-transparent md:text-muted-foreground md:ring-0",
                  !isToday && !isSelected && isCurrentMonth && "text-foreground",
                  !isToday && !isSelected && !isCurrentMonth && "text-muted-foreground/40"
                )}
              >
                {format(day, "d")}
              </span>

              {dayEvents.length > 0 && (
                <div className="flex items-center justify-center gap-0.5 lg:hidden">
                  {dayEvents.slice(0, 3).map((evt) => (
                    <span
                      key={evt.id}
                      className={cn("size-1 rounded-full", getEventDotColor(evt.color))}
                    />
                  ))}
                </div>
              )}

              <div className="mt-0.5 hidden flex-1 flex-col gap-1 overflow-hidden lg:flex">
                {dayEvents.slice(0, 3).map((evt) => (
                  <div
                    key={evt.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveModalEvent(evt);
                    }}
                    className={cn(
                      "flex cursor-pointer items-center gap-1 truncate rounded-lg px-1.5 py-0.5 text-xs font-semibold transition-colors hover:shadow-sm lg:text-sm",
                      getPillStyles(evt.color)
                    )}
                    title={evt.title}
                  >
                    {evt.type === "meeting" && <Video className="size-2.5 shrink-0 text-violet-500" />}
                    {evt.type === "task" && <CheckSquare2 className="size-2.5 shrink-0 text-primary" />}
                    {evt.type === "notice" && <Megaphone className="size-2.5 shrink-0 text-amber-500" />}
                    {evt.type === "sprint" && <CalendarDays className="size-2.5 shrink-0 text-emerald-500" />}
                    <span className="truncate">{evt.title}</span>
                  </div>
                ))}
                {dayEvents.length > 3 && (
                  <div className="py-0.5 text-center text-xs font-semibold leading-none text-muted-foreground lg:text-sm">
                    + {dayEvents.length - 3} more
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
        </div>

        {/* Selected Day — sidebar agenda */}
        <div className="border-t border-border/40 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
      <AnimatePresence mode="wait">
        <motion.div
          key={selectedDate.toString()}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="space-y-3 sm:space-y-4 lg:sticky lg:top-4"
        >
          <div className="border-b border-border/40 pb-2.5 sm:pb-3">
            <span className="block text-xs font-bold uppercase tracking-wider text-primary sm:text-sm">
              Selected day
            </span>
            <h3 className="text-sm font-extrabold text-foreground sm:text-base">
              {format(selectedDate, "EEE, MMM d")}
            </h3>
            <p className="text-xs text-muted-foreground sm:text-sm">
              {selectedDayEvents.length} {selectedDayEvents.length === 1 ? "event" : "events"}
            </p>
          </div>

          {selectedDayEvents.length > 0 ? (
            <div className="max-h-[240px] space-y-2.5 overflow-y-auto pr-1 sm:max-h-[320px] sm:space-y-3 md:max-h-[360px] lg:max-h-[420px]">
              {selectedDayEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="rounded-lg border border-border/40 bg-muted/20 p-2.5 transition-all hover:border-primary/20 sm:p-3"
                >
                  <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
                    <div className={cn("shrink-0 rounded-lg p-1.5 sm:p-2", getEventTypeIconClass(evt.type))}>
                      {evt.type === "meeting" && <Video className="size-3.5 sm:size-4" />}
                      {evt.type === "task" && <CheckSquare2 className="size-3.5 sm:size-4" />}
                      {evt.type === "notice" && <Megaphone className="size-3.5 sm:size-4" />}
                      {evt.type === "sprint" && <CalendarDays className="size-3.5 sm:size-4" />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:text-sm">
                        {evt.type}
                      </span>
                      <h4 className="truncate text-xs font-bold leading-snug text-foreground sm:text-sm">{evt.title}</h4>

                      {evt.type === "meeting" && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-muted-foreground sm:mt-2">
                          <Clock className="size-3 shrink-0 text-primary" />
                          <span>
                            {format(new Date(evt.raw.startTime), "h:mm a")} -{" "}
                            {evt.raw.endTime ? format(new Date(evt.raw.endTime), "h:mm a") : "End"}
                          </span>
                          {evt.raw.organizer && (
                            <>
                              <span className="hidden sm:inline">·</span>
                              <span className="flex min-w-0 items-center gap-1">
                                <User className="size-3 shrink-0 text-violet-500" />
                                <span className="truncate">
                                  {evt.raw.organizer.firstName} {evt.raw.organizer.lastName}
                                </span>
                              </span>
                            </>
                          )}
                        </div>
                      )}

                      {evt.type === "task" && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-muted-foreground sm:mt-2">
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 font-bold uppercase",
                              evt.raw.priority === "high"
                                ? "bg-destructive/10 text-destructive"
                                : evt.raw.priority === "medium"
                                  ? "bg-amber-500/10 text-amber-600"
                                  : "bg-muted text-muted-foreground"
                            )}
                          >
                            {evt.raw.priority} Priority
                          </span>
                          <span className="hidden sm:inline">·</span>
                          <span className="capitalize">{evt.raw.status.replace("-", " ")}</span>
                        </div>
                      )}

                      {evt.type === "notice" && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-muted-foreground sm:mt-2">
                          <span className="rounded-full bg-amber-500/10 px-1.5 py-0.5 font-bold uppercase text-amber-600 dark:text-amber-400">
                            {evt.raw.priority}
                          </span>
                          <span className="hidden sm:inline">·</span>
                          <span className="truncate">by {evt.raw.authorName}</span>
                        </div>
                      )}

                      {evt.type === "sprint" && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-muted-foreground sm:mt-2">
                          <span className="rounded-full bg-emerald-500/10 px-1.5 py-0.5 font-bold uppercase text-emerald-600 dark:text-emerald-400">
                            {evt.raw.status}
                          </span>
                          {evt.raw.goal && (
                            <>
                              <span className="hidden sm:inline">·</span>
                              <span className="truncate italic">&quot;{evt.raw.goal}&quot;</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {evt.type === "meeting" && (
                    <Button
                      onClick={() => navigate(`/meetings/${evt.raw.id}`)}
                      size="sm"
                      className="mt-2.5 h-8 w-full rounded-lg border-0 bg-violet-500 px-3 text-xs font-extrabold text-white shadow-md shadow-violet-500/20 hover:bg-violet-600 sm:mt-3 sm:w-auto sm:text-sm"
                    >
                      Join Meeting
                    </Button>
                  )}

                  {evt.type === "task" && (
                    <Button
                      onClick={() => navigate(`/tasks`)}
                      variant="ghost"
                      size="icon"
                      className="mt-2 size-8 shrink-0 self-end rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary sm:mt-3"
                      title="Manage Task"
                    >
                      <ArrowRight className="size-4" />
                    </Button>
                  )}

                  {evt.type === "notice" && (
                    <Button
                      onClick={() => navigate(`/noticeboard`)}
                      variant="ghost"
                      size="icon"
                      className="mt-2 size-8 shrink-0 self-end rounded-lg text-muted-foreground hover:bg-amber-500/10 hover:text-amber-600 sm:mt-3"
                      title="Read Announcement"
                    >
                      <ArrowRight className="size-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border/50 bg-muted/20 p-4 text-center sm:p-6">
              <CalendarDays className="mb-2 size-5 text-muted-foreground/40 sm:size-6" />
              <p className="text-xs font-medium text-muted-foreground sm:text-sm">Nothing scheduled</p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
        </div>
      </div>

      {/* Event Detail Modal */}
      <AnimatePresence>
        {activeModalEvent && (
          <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveModalEvent(null)}
              className="absolute inset-0 bg-transparent backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", duration: 0.35 }}
              className="relative z-10 max-h-[min(90vh,640px)] w-full max-w-md overflow-y-auto rounded-lg border border-border/40 bg-card p-4 shadow-[0_24px_60px_rgba(15,23,42,0.15)] sm:p-6"
            >
              <div className={cn("absolute left-0 right-0 top-0 h-1.5", getModalAccentBar(activeModalEvent.type))} />

              <button
                onClick={() => setActiveModalEvent(null)}
                className="absolute right-4 top-4 flex size-7 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-lg font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                &times;
              </button>

              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className={cn("shrink-0 rounded-lg p-2", getEventTypeIconClass(activeModalEvent.type))}>
                    {activeModalEvent.type === "meeting" && <Video className="size-5" />}
                    {activeModalEvent.type === "task" && <CheckSquare2 className="size-5" />}
                    {activeModalEvent.type === "notice" && <Megaphone className="size-5" />}
                    {activeModalEvent.type === "sprint" && <CalendarDays className="size-5" />}
                  </div>
                  <div>
                    <span className="block text-[9px] font-extrabold uppercase tracking-widest text-muted-foreground">
                      {activeModalEvent.type} Details
                    </span>
                    <span className="text-[11px] font-bold text-muted-foreground">
                      Scheduled for {format(activeModalEvent.date, "MMMM d, yyyy")}
                    </span>
                  </div>
                </div>

                <h3 className="text-sm font-extrabold leading-snug text-foreground sm:text-base">{activeModalEvent.title}</h3>

                <div className="space-y-3 rounded-lg border border-border/40 bg-muted/30 p-4 text-sm">
                  {activeModalEvent.type === "meeting" && (
                    <>
                      <div className="flex justify-between border-b border-border/40 py-1">
                        <span className="font-bold text-muted-foreground">Duration</span>
                        <span className="font-extrabold text-foreground">
                          {format(new Date(activeModalEvent.raw.startTime), "h:mm a")} -{" "}
                          {activeModalEvent.raw.endTime
                            ? format(new Date(activeModalEvent.raw.endTime), "h:mm a")
                            : "End"}
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-border/40 py-1">
                        <span className="font-bold text-muted-foreground">Organizer</span>
                        <span className="font-extrabold text-foreground">
                          {activeModalEvent.raw.organizer?.firstName || "System"}{" "}
                          {activeModalEvent.raw.organizer?.lastName || ""}
                        </span>
                      </div>
                      {activeModalEvent.raw.description && (
                        <div className="py-1">
                          <span className="mb-1 block font-bold text-muted-foreground">Description</span>
                          <p className="font-semibold leading-relaxed text-muted-foreground">
                            {activeModalEvent.raw.description}
                          </p>
                        </div>
                      )}
                    </>
                  )}

                  {activeModalEvent.type === "task" && (
                    <>
                      <div className="flex justify-between border-b border-border/40 py-1">
                        <span className="font-bold text-muted-foreground">Priority</span>
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold uppercase",
                            activeModalEvent.raw.priority === "high"
                              ? "bg-destructive/10 text-destructive"
                              : activeModalEvent.raw.priority === "medium"
                                ? "bg-amber-500/10 text-amber-600"
                                : "bg-muted text-muted-foreground"
                          )}
                        >
                          {activeModalEvent.raw.priority}
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-border/40 py-1">
                        <span className="font-bold text-muted-foreground">Status</span>
                        <span className="font-extrabold capitalize text-foreground">
                          {activeModalEvent.raw.status.replace("-", " ")}
                        </span>
                      </div>
                      {activeModalEvent.raw.storyPoints && (
                        <div className="flex justify-between border-b border-border/40 py-1">
                          <span className="font-bold text-muted-foreground">Story Points</span>
                          <span className="font-extrabold text-foreground">
                            {activeModalEvent.raw.storyPoints} pts
                          </span>
                        </div>
                      )}
                      {activeModalEvent.raw.description && (
                        <div className="py-1">
                          <span className="mb-1 block font-bold text-muted-foreground">Task Scope</span>
                          <p className="font-semibold leading-relaxed text-muted-foreground">
                            {activeModalEvent.raw.description}
                          </p>
                        </div>
                      )}
                    </>
                  )}

                  {activeModalEvent.type === "notice" && (
                    <>
                      <div className="flex justify-between border-b border-border/40 py-1">
                        <span className="font-bold text-muted-foreground">Published By</span>
                        <span className="font-extrabold text-foreground">{activeModalEvent.raw.authorName}</span>
                      </div>
                      <div className="flex justify-between border-b border-border/40 py-1">
                        <span className="font-bold text-muted-foreground">Priority Level</span>
                        <span className="font-extrabold uppercase text-amber-600 dark:text-amber-400">
                          {activeModalEvent.raw.priority}
                        </span>
                      </div>
                      {activeModalEvent.raw.content && (
                        <div className="max-h-[140px] overflow-y-auto py-1">
                          <span className="mb-1 block font-bold text-muted-foreground">Announcement Body</span>
                          <p className="whitespace-pre-line font-semibold leading-relaxed text-muted-foreground">
                            {activeModalEvent.raw.content}
                          </p>
                        </div>
                      )}
                    </>
                  )}

                  {activeModalEvent.type === "sprint" && (
                    <>
                      <div className="flex justify-between border-b border-border/40 py-1">
                        <span className="font-bold text-muted-foreground">Sprint Lifecycle</span>
                        <span className="font-extrabold uppercase text-emerald-600 dark:text-emerald-400">
                          {activeModalEvent.raw.status}
                        </span>
                      </div>
                      {activeModalEvent.raw.startDate && (
                        <div className="flex justify-between border-b border-border/40 py-1">
                          <span className="font-bold text-muted-foreground">Start Date</span>
                          <span className="font-extrabold text-foreground">
                            {format(new Date(activeModalEvent.raw.startDate), "MMM d, yyyy")}
                          </span>
                        </div>
                      )}
                      {activeModalEvent.raw.endDate && (
                        <div className="flex justify-between border-b border-border/40 py-1">
                          <span className="font-bold text-muted-foreground">End Date</span>
                          <span className="font-extrabold text-foreground">
                            {format(new Date(activeModalEvent.raw.endDate), "MMM d, yyyy")}
                          </span>
                        </div>
                      )}
                      {activeModalEvent.raw.goal && (
                        <div className="py-1">
                          <span className="mb-1 block font-bold text-muted-foreground">Sprint Goal</span>
                          <p className="font-semibold italic leading-relaxed text-muted-foreground">
                            &quot;{activeModalEvent.raw.goal}&quot;
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="flex flex-col-reverse items-stretch gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5">
                  <Button
                    onClick={() => setActiveModalEvent(null)}
                    variant="outline"
                    size="sm"
                    className="h-9 rounded-lg border-border/60 px-4 text-sm font-bold text-muted-foreground"
                  >
                    Close
                  </Button>

                  {activeModalEvent.type === "meeting" && (
                    <Button
                      onClick={() => {
                        setActiveModalEvent(null);
                        navigate(`/meetings/${activeModalEvent.raw.id}`);
                      }}
                      size="sm"
                      className="h-9 rounded-lg border-0 bg-violet-500 px-4 text-sm font-extrabold text-white shadow-lg shadow-violet-500/20 hover:bg-violet-600"
                    >
                      Join Meeting
                    </Button>
                  )}

                  {activeModalEvent.type === "task" && (
                    <Button
                      onClick={() => {
                        setActiveModalEvent(null);
                        navigate(`/tasks`);
                      }}
                      size="sm"
                      className="h-9 rounded-lg border-0 bg-primary px-4 text-sm font-extrabold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95"
                    >
                      View Board
                    </Button>
                  )}

                  {activeModalEvent.type === "notice" && (
                    <Button
                      onClick={() => {
                        setActiveModalEvent(null);
                        navigate(`/noticeboard`);
                      }}
                      size="sm"
                      className="h-9 rounded-lg border-0 bg-amber-500 px-4 text-sm font-extrabold text-white shadow-lg shadow-amber-500/20 hover:bg-amber-600"
                    >
                      Read Announcements
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DashboardPanel>
  );
}
