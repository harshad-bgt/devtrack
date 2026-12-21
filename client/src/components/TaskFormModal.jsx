import { useState } from "react";
import { getErrorMessage } from "../api/axios";
import { tasksApi } from "../api/resources";
import { PRIORITIES, TASK_STATUSES, toDateInputValue } from "../utils/formatters";
import Modal from "./Modal";

const TaskFormContent = ({
  initialData,
  projects,
  defaultProjectId,
  onClose,
  onSaved,
}) => {
  const isEdit = Boolean(initialData?._id);
  const initialProjectId =
    initialData?.project?._id ||
    initialData?.project ||
    defaultProjectId ||
    projects[0]?._id ||
    "";

  const [formData, setFormData] = useState({
    title: initialData?.title || "",
    description: initialData?.description || "",
    project: initialProjectId,
    status: initialData?.status || "Todo",
    priority: initialData?.priority || "Medium",
    dueDate: toDateInputValue(initialData?.dueDate),
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.title.trim() || formData.title.trim().length < 2) {
      setError("Task title must be at least 2 characters.");
      return;
    }

    if (!formData.project) {
      setError("Please select an associated project.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        project: formData.project,
        status: formData.status,
        priority: formData.priority,
        dueDate: formData.dueDate || null,
      };

      const data = isEdit
        ? await tasksApi.update(initialData._id, payload)
        : await tasksApi.create(payload);

      onSaved(data.task, isEdit ? "updated" : "created");
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save task"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="task-title"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Task Title <span className="text-rose-500">*</span>
        </label>
        <input
          id="task-title"
          type="text"
          name="title"
          value={formData.title}
          onChange={handleChange}
          placeholder="e.g., Implement JWT refresh middleware"
          required
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="task-project"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Project <span className="text-rose-500">*</span>
        </label>
        <select
          id="task-project"
          name="project"
          value={formData.project}
          onChange={handleChange}
          required
          disabled={Boolean(defaultProjectId && !isEdit)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-600"
        >
          <option value="" disabled>
            Select a project
          </option>
          {projects.map((proj) => (
            <option key={proj._id} value={proj._id}>
              {proj.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="task-description"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Description
        </label>
        <textarea
          id="task-description"
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows={3}
          placeholder="Acceptance criteria or implementation notes..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="task-status"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Status
          </label>
          <select
            id="task-status"
            name="status"
            value={formData.status}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="task-priority"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Priority
          </label>
          <select
            id="task-priority"
            name="priority"
            value={formData.priority}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="task-due-date"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Due Date
          </label>
          <input
            id="task-due-date"
            type="date"
            name="dueDate"
            value={formData.dueDate}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting || projects.length === 0}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? "Saving..." : isEdit ? "Save Changes" : "Create Task"}
        </button>
      </div>
    </form>
  );
};

const TaskFormModal = ({
  isOpen,
  onClose,
  onSaved,
  projects = [],
  initialData = null,
  defaultProjectId = "",
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? "Edit Task" : "New Task"}
      subtitle={
        initialData
          ? "Update task details, status, or due date."
          : "Add an actionable task to one of your projects."
      }
    >
      {isOpen && (
        <TaskFormContent
          key={`${initialData?._id || "new-task"}-${defaultProjectId}`}
          initialData={initialData}
          projects={projects}
          defaultProjectId={defaultProjectId}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
};

export default TaskFormModal;
