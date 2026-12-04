import mongoose from "mongoose";
import { getNewOrganizationBillingFields } from "../constants/plans";

const billingDefaults = getNewOrganizationBillingFields();

const subscriptionLimitsSchema = new mongoose.Schema(
  {
    storageBytes: { type: Number, required: true },
    videoMinutesPerMonth: { type: Number, required: true },
    maxMeetingParticipants: { type: Number, default: 0 },
    maxRooms: { type: Number, default: 0 },
    modules: { type: [String], default: [] },
  },
  { _id: false }
);

const subscriptionSchema = new mongoose.Schema(
  {
    plan: {
      type: String,
      enum: ["starter", "team", "business", "enterprise"],
      default: "starter",
    },
    status: {
      type: String,
      enum: ["trialing", "active", "past_due", "canceled"],
      default: "active",
    },
    seatLimit: { type: Number, default: billingDefaults.subscription.seatLimit },
    limits: {
      type: subscriptionLimitsSchema,
      default: () => ({ ...billingDefaults.subscription.limits }),
    },
    stripeCustomerId: { type: String },
    stripeSubscriptionId: { type: String },
    currentPeriodEnd: { type: Date },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    cancelAt: { type: Date },
    trialEndsAt: { type: Date },
  },
  { _id: false }
);

const usageSchema = new mongoose.Schema(
  {
    storageUsedBytes: { type: Number, default: 0, min: 0 },
    videoMinutesUsed: { type: Number, default: 0, min: 0 },
    seatCount: { type: Number, default: 1, min: 0 },
  },
  { _id: false }
);

const onboardingProgressSchema = new mongoose.Schema(
  {
    currentStep: { type: String, default: "welcome" },
    completedSteps: { type: [String], default: [] },
    dismissedAt: { type: Date },
    createdTaskIds: { type: [String], default: [] },
    createdSprintId: { type: String },
    sampleTasksUsed: { type: Boolean, default: false },
  },
  { _id: false }
);

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    settings: { type: mongoose.Schema.Types.Mixed },
    subscription: {
      type: subscriptionSchema,
      default: () => ({ ...billingDefaults.subscription }),
    },
    usage: {
      type: usageSchema,
      default: () => ({ ...billingDefaults.usage }),
    },
    emailSettings: {
      provider: { type: String, enum: ["smtp", "sendgrid", "mailgun", "ses"], default: "smtp" },
      smtpHost: { type: String },
      smtpPort: { type: Number },
      smtpUser: { type: String },
      smtpPassword: { type: String },
      smtpSecure: { type: Boolean },
      fromEmail: { type: String },
      fromName: { type: String },
      sendgridApiKey: { type: String },
      mailgunApiKey: { type: String },
      mailgunDomain: { type: String },
      sesRegion: { type: String },
      sesAccessKey: { type: String },
      sesSecretKey: { type: String },
    },
    adminNotes: { type: String, default: "" },
    onboardingCompleted: { type: Boolean },
    onboardingProgress: {
      type: onboardingProgressSchema,
      default: () => ({
        currentStep: "welcome",
        completedSteps: [],
        createdTaskIds: [],
        sampleTasksUsed: false,
      }),
    },
  },
  { timestamps: true }
);

organizationSchema.virtual("id").get(function () {
  return this._id.toString();
});
organizationSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Organization =
  mongoose.models.Organization || mongoose.model("Organization", organizationSchema);
