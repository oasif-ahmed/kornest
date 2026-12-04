import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Download, FileSpreadsheet, FileText } from "lucide-react";

export function LeaveExportPanel({
  year,
  onYearChange,
  yearOptions,
  onDownloadCsv,
  onDownloadExcel,
  isDownloading,
}: {
  year: number;
  onYearChange: (year: number) => void;
  yearOptions: number[];
  onDownloadCsv: () => void;
  onDownloadExcel: () => void;
  isDownloading: boolean;
}) {
  return (
    <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden w-full max-w-2xl">
      <CardHeader className="p-6 border-b border-border dark:border-border">
        <CardTitle className="text-md font-bold text-foreground">Export Leave Data</CardTitle>
        <CardDescription className="text-sm text-muted-foreground dark:text-muted-foreground font-semibold">
          Download leave requests and balances for a fiscal year as CSV or Excel.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        <div className="space-y-2 max-w-xs">
          <Label>Fiscal year</Label>
          <Select value={String(year)} onValueChange={(v) => onYearChange(Number(v))}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={onDownloadCsv}
            disabled={isDownloading}
            className="h-10 bg-primary hover:bg-primary text-white font-bold text-sm px-4 rounded-lg border-none"
          >
            <FileText className="w-4 h-4 mr-2" />
            Download CSV
          </Button>
          <Button
            onClick={onDownloadExcel}
            disabled={isDownloading}
            variant="outline"
            className="h-10 font-bold text-sm px-4 rounded-lg border-border dark:border-border"
          >
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            Download Excel
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold flex items-center gap-1.5">
          <Download className="w-3 h-3" />
          Exports include all leave requests and current balances for the selected year.
        </p>
      </CardContent>
    </Card>
  );
}
