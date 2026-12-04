import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, default: "" },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: false },
    role: { type: String, enum: ["owner", "admin", "member"], default: "member" },
    emailVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String },
    emailVerificationExpiry: { type: Date },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorMethod: { type: String, enum: ["email", "authenticator"] },
    twoFactorSecret: { type: String },
    phone: { type: String },
    bio: { type: String },
    avatarUrl: { type: String },
    passwordResetToken: { type: String },
    passwordResetExpiry: { type: Date },
    timezone: { type: String, default: "UTC" },
    title: { type: String },
    department: { type: String },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },
    hireDate: { type: Date },
    /** When set and within date range, leave approval steps for this user route to the delegate. */
    delegateApproverId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },
    delegateStartDate: { type: Date },
    delegateEndDate: { type: Date },
    notificationPreferences: {
      emailNotifications: { type: Boolean, default: true },
      leaveEmail: { type: Boolean, default: true },
      noticeDigestEmail: { type: Boolean, default: true },
    },
    lastSeenAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ organizationId: 1 });

userSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.password;
    return ret;
  },
});

export const User = mongoose.models.User || mongoose.model("User", userSchema);
