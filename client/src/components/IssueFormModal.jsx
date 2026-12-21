import { useState } from "react";
import { getErrorMessage } from "../api/axios";
import { issuesApi } from "../api/resources";
import { ISSUE_SEVERITIES, ISSUE_STATUSES } from "../utils/formatters";
import Modal from "./Modal";

const IssueFormContent = ({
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
    severity: initialData?.severity || "Medium",
    status: initialData?.status || "Open",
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
      setError("Issue title must be at least 2 characters.");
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
        severity: formData.severity,
        status: formData.status,
      };

      const data = isEdit
        ? await issuesApi.update(initialData._id, payload)
        : await issuesApi.create(payload);

      onSaved(data.issue, isEdit ? "updated" : "created");
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save issue"));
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
          htmlFor="issue-title"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Issue Title <span className="text-rose-500">*</span>
        </label>
        <input
          id="issue-title"
          type="text"
          name="title"
          value={formData.title}
          onChange={handleChange}
          placeholder="e.g., Login token fails to refresh after 500 error"
          required
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="issue-project"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Project <span className="text-rose-500">*</span>
        </label>
        <select
          id="issue-project"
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
          htmlFor="issue-description"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Description
        </label>
        <textarea
          id="issue-description"
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows={3}
          placeholder="Steps to reproduce, expected vs actual behavior..."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="issue-severity"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Severity
          </label>
          <select
            id="issue-severity"
            name="severity"
            value={formData.severity}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {ISSUE_SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {severity}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="issue-status"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Status
          </label>
          <select
            id="issue-status"
            name="status"
            value={formData.status}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {ISSUE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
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
          {submitting
            ? "Saving..."
            : isEdit
              ? "Save Changes"
              : "Report Issue"}
        </button>
      </div>
    </form>
  );
};

const IssueFormModal = ({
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
      title={initialData ? "Edit Issue" : "Report Issue"}
      subtitle={
        initialData
          ? "Update severity, status, or bug details."
          : "Log a bug or technical issue for one of your projects."
      }
    >
      {isOpen && (
        <IssueFormContent
          key={`${initialData?._id || "new-issue"}-${defaultProjectId}`}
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

export default IssueFormModal;
