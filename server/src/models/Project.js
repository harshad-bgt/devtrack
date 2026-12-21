import mongoose from "mongoose";

export const PROJECT_STATUSES = ["Planning", "Active", "Completed"];
export const PROJECT_PRIORITIES = ["Low", "Medium", "High"];

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    startDate: {
      type: Date,
      default: null,
    },
    deadline: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: "Planning",
    },
    priority: {
      type: String,
      enum: PROJECT_PRIORITIES,
      default: "Medium",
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

projectSchema.index({ user: 1, createdAt: -1 });
projectSchema.index({ user: 1, status: 1, createdAt: -1 });
projectSchema.index({ user: 1, priority: 1, createdAt: -1 });
projectSchema.index({ user: 1, status: 1, priority: 1, createdAt: -1 });

const Project = mongoose.model("Project", projectSchema);

export default Project;
