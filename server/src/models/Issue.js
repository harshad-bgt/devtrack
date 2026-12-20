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
      index: true,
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
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

const Issue = mongoose.model("Issue", issueSchema);

export default Issue;
