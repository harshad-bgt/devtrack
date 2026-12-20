import express from "express";
import protect from "../middleware/authMiddleware.js";
import {
  getIssues,
  getIssueById,
  createIssue,
  updateIssue,
  updateIssueStatus,
  deleteIssue,
} from "../controllers/issueController.js";

const router = express.Router();

router.use(protect);

router.route("/").get(getIssues).post(createIssue);
router.patch("/:id/status", updateIssueStatus);
router.route("/:id").get(getIssueById).put(updateIssue).delete(deleteIssue);

export default router;
