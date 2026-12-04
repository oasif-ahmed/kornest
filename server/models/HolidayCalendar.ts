import mongoose from "mongoose";

const holidayCalendarSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    date: { type: Date, required: true },
    name: { type: String, required: true, trim: true },
    location: { type: String, trim: true },
  },
  { timestamps: true }
);

holidayCalendarSchema.index({ organizationId: 1, date: 1 }, { unique: true });

holidayCalendarSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const HolidayCalendar =
  mongoose.models.HolidayCalendar || mongoose.model("HolidayCalendar", holidayCalendarSchema);
