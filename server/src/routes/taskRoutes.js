import express from "express";
import protect from "../middleware/authMiddleware.js";
import {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
} from "../controllers/taskController.js";

const router = express.Router();

router.use(protect);

router.route("/").get(getTasks).post(createTask);
router.patch("/:id/status", updateTaskStatus);
router.route("/:id").get(getTaskById).put(updateTask).delete(deleteTask);

export default router;
