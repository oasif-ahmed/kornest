import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Trash2 } from "lucide-react";
import { format } from "date-fns";
import type { HolidayItem } from "./leaveTypes";

export function LeaveHolidaysPanel({
  holidays,
  isLoading,
  holidayName,
  onHolidayNameChange,
  holidayDate,
  onHolidayDateChange,
  onCreate,
  isCreating,
  onSeed,
  isSeeding,
  onDelete,
  isDeleting,
}: {
  holidays: HolidayItem[];
  isLoading: boolean;
  holidayName: string;
  onHolidayNameChange: (value: string) => void;
  holidayDate: string;
  onHolidayDateChange: (value: string) => void;
  onCreate: () => void;
  isCreating: boolean;
  onSeed: () => void;
  isSeeding: boolean;
  onDelete: (id: string) => void;
  isDeleting: boolean;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">
      <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden lg:col-span-2">
        <CardHeader className="p-6 border-b border-border dark:border-border flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-md font-bold text-foreground">Public Holiday Calendar</CardTitle>
            <CardDescription className="text-sm text-muted-foreground dark:text-muted-foreground font-semibold">
              Holidays are excluded from working-day calculations across leave requests.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            onClick={onSeed}
            disabled={isSeeding}
            className="h-9 font-bold text-sm px-4 rounded-lg border-border dark:border-border shrink-0"
          >
            {isSeeding ? "Seeding..." : "Seed default holidays"}
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-16 text-center text-muted-foreground text-sm font-semibold">Loading holidays...</div>
          ) : holidays.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground dark:text-muted-foreground flex flex-col items-center gap-2">
              <CalendarDays className="w-8 h-8 text-muted-foreground" />
              <span className="text-sm font-semibold">No holidays configured for this year</span>
              <span className="text-sm">Add one manually or seed the default holiday set.</span>
            </div>
          ) : (
            <div className="divide-y divide-border/60 dark:divide-border/60">
              {holidays.map((holiday) => (
                <div key={holiday.id} className="flex items-center justify-between px-6 py-3.5">
                  <div className="flex items-center gap-3">
                    <Badge className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900 font-bold text-[10px] px-2 py-0.5 rounded-full shrink-0">
                      {format(new Date(holiday.date), "MMM d, yyyy")}
                    </Badge>
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-foreground dark:text-foreground">{holiday.name}</span>
                      {holiday.location && (
                        <span className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold">{holiday.location}</span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => onDelete(holiday.id)}
                    disabled={isDeleting}
                    className="h-8 w-8 rounded-lg border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-950 dark:hover:bg-rose-950/20"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
        <CardHeader className="p-6 border-b border-border dark:border-border">
          <CardTitle className="text-md font-bold text-foreground">Add Holiday</CardTitle>
          <CardDescription className="text-sm text-muted-foreground dark:text-muted-foreground font-semibold">
            Register a new public holiday for your organization.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="holiday-date">Date</Label>
            <Input
              id="holiday-date"
              type="date"
              value={holidayDate}
              onChange={(e) => onHolidayDateChange(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="holiday-name">Name</Label>
            <Input
              id="holiday-name"
              placeholder="e.g. Independence Day"
              value={holidayName}
              onChange={(e) => onHolidayNameChange(e.target.value)}
            />
          </div>
          <Button
            onClick={onCreate}
            disabled={isCreating || !holidayDate || !holidayName.trim()}
            className="w-full bg-primary hover:bg-primary text-white font-bold text-sm h-10 rounded-lg border-none"
          >
            {isCreating ? "Adding..." : "Add holiday"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
