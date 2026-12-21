import { useState } from "react";
import { getErrorMessage } from "../api/axios";
import { projectsApi } from "../api/resources";
import { PRIORITIES, PROJECT_STATUSES, toDateInputValue } from "../utils/formatters";
import Modal from "./Modal";

const ProjectFormContent = ({ initialData, onClose, onSaved }) => {
  const isEdit = Boolean(initialData?._id);

  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    description: initialData?.description || "",
    startDate: toDateInputValue(initialData?.startDate),
    deadline: toDateInputValue(initialData?.deadline),
    status: initialData?.status || "Planning",
    priority: initialData?.priority || "Medium",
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

    if (!formData.name.trim() || formData.name.trim().length < 2) {
      setError("Project name must be at least 2 characters.");
      return;
    }

    if (
      formData.startDate &&
      formData.deadline &&
      formData.deadline < formData.startDate
    ) {
      setError("Deadline cannot be earlier than start date.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        startDate: formData.startDate || null,
        deadline: formData.deadline || null,
        status: formData.status,
        priority: formData.priority,
      };

      const data = isEdit
        ? await projectsApi.update(initialData._id, payload)
        : await projectsApi.create(payload);

      onSaved(data.project, isEdit ? "updated" : "created");
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save project"));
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
          htmlFor="project-name"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Project Name <span className="text-rose-500">*</span>
        </label>
        <input
          id="project-name"
          type="text"
          name="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="e.g., E-Commerce API v2"
          required
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="project-description"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Description
        </label>
        <textarea
          id="project-description"
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows={3}
          placeholder="Brief overview of goals, scope, or tech stack..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="project-status"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Status
          </label>
          <select
            id="project-status"
            name="status"
            value={formData.status}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="project-priority"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Priority
          </label>
          <select
            id="project-priority"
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
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="project-start-date"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Start Date
          </label>
          <input
            id="project-start-date"
            type="date"
            name="startDate"
            value={formData.startDate}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="project-deadline"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Deadline
          </label>
          <input
            id="project-deadline"
            type="date"
            name="deadline"
            value={formData.deadline}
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
          disabled={submitting}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting
            ? "Saving..."
            : isEdit
              ? "Save Changes"
              : "Create Project"}
        </button>
      </div>
    </form>
  );
};

const ProjectFormModal = ({ isOpen, onClose, onSaved, initialData = null }) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? "Edit Project" : "New Project"}
      subtitle={
        initialData
          ? "Update project timeline, status, or priority."
          : "Create a new project to organize tasks and track issues."
      }
    >
      {isOpen && (
        <ProjectFormContent
          key={initialData?._id || "new-project"}
          initialData={initialData}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
};

export default ProjectFormModal;
