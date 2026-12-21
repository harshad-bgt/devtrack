import mongoose from "mongoose";

export const ISSUE_SEVERITIES = ["Low", "Medium", "High", "Critical"];
export const ISSUE_STATUSES = ["Open", "In Progress", "Resolved"];

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: "",
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    severity: {
      type: String,
      enum: ISSUE_SEVERITIES,
      default: "Medium",
    },
    status: {
      type: String,
      enum: ISSUE_STATUSES,
      default: "Open",
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

issueSchema.index({ user: 1, createdAt: -1 });
issueSchema.index({ user: 1, project: 1, status: 1, createdAt: -1 });
issueSchema.index({ user: 1, status: 1, severity: 1, createdAt: -1 });
issueSchema.index({ user: 1, severity: 1, createdAt: -1 });

const Issue = mongoose.model("Issue", issueSchema);

export default Issue;
