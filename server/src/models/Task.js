import mongoose from "mongoose";

export const TASK_STATUSES = ["Todo", "In Progress", "Done"];
export const TASK_PRIORITIES = ["Low", "Medium", "High"];

const taskSchema = new mongoose.Schema(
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
      maxlength: 1000,
      default: "",
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: "Todo",
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: "Medium",
    },
    dueDate: {
      type: Date,
      default: null,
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

taskSchema.index({ user: 1, createdAt: -1 });
taskSchema.index({ user: 1, project: 1, status: 1, createdAt: -1 });
taskSchema.index({ user: 1, status: 1, priority: 1, createdAt: -1 });
taskSchema.index({ user: 1, priority: 1, createdAt: -1 });

const Task = mongoose.model("Task", taskSchema);

export default Task;
