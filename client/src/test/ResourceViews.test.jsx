import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Projects from "../pages/Projects";
import Tasks from "../pages/Tasks";
import Issues from "../pages/Issues";
import { issuesApi, projectsApi, tasksApi } from "../api/resources";

vi.mock("../api/resources", () => ({
  projectsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  tasksApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
    remove: vi.fn(),
  },
  issuesApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
    remove: vi.fn(),
  },
}));

describe("Projects, Tasks, and Issues pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders Projects with pagination controls and opens Next page", async () => {
    const user = userEvent.setup();
    projectsApi.list
      .mockResolvedValueOnce({
        projects: [
          {
            _id: "p1",
            name: "DevTrack v1",
            description: "First project",
            status: "Active",
            priority: "High",
            taskStats: { total: 2, completed: 1 },
            openIssuesCount: 1,
          },
        ],
        pagination: {
          page: 1,
          limit: 9,
          total: 10,
          totalPages: 2,
          hasNextPage: true,
          hasPrevPage: false,
        },
      })
      .mockResolvedValueOnce({
        projects: [
          {
            _id: "p10",
            name: "DevTrack v2",
            description: "Second page project",
            status: "Planning",
            priority: "Low",
            taskStats: { total: 0, completed: 0 },
            openIssuesCount: 0,
          },
        ],
        pagination: {
          page: 2,
          limit: 9,
          total: 10,
          totalPages: 2,
          hasNextPage: false,
          hasPrevPage: true,
        },
      });

    render(
      <MemoryRouter>
        <Projects />
      </MemoryRouter>
    );

    expect(await screen.findByText("DevTrack v1")).toBeInTheDocument();
    expect(screen.getByText("1 open issue")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /next page/i }));

    expect(await screen.findByText("DevTrack v2")).toBeInTheDocument();
    expect(projectsApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, limit: 9 }),
      expect.any(Object)
    );
  });

  it("creates a project via ProjectFormModal and shows success feedback", async () => {
    const user = userEvent.setup();
    projectsApi.list
      .mockResolvedValueOnce({
        projects: [],
        pagination: {
          page: 1,
          limit: 9,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPrevPage: false,
        },
      })
      .mockResolvedValueOnce({
        projects: [
          {
            _id: "p-new",
            name: "API Hardening",
            status: "Planning",
            priority: "Medium",
            taskStats: { total: 0, completed: 0 },
            openIssuesCount: 0,
          },
        ],
        pagination: {
          page: 1,
          limit: 9,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      });

    projectsApi.create.mockResolvedValueOnce({
      project: { _id: "p-new", name: "API Hardening" },
    });

    render(
      <MemoryRouter>
        <Projects />
      </MemoryRouter>
    );

    expect(await screen.findByText("No projects yet")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /new project/i }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(/project name/i), "API Hardening");
    await user.click(within(dialog).getByRole("button", { name: /create project/i }));

    await waitFor(() => {
      expect(projectsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: "API Hardening" })
      );
    });
    expect(
      await screen.findByText('Project "API Hardening" created successfully.')
    ).toBeInTheDocument();
    expect(await screen.findByText("API Hardening")).toBeInTheDocument();
  });

  it("updates task status inline on Tasks page and handles Issues empty state", async () => {
    const user = userEvent.setup();
    projectsApi.list.mockResolvedValue({
      projects: [{ _id: "p1", name: "DevTrack" }],
    });
    tasksApi.list.mockResolvedValueOnce({
      tasks: [
        {
          _id: "t1",
          title: "Write unit tests",
          status: "Todo",
          priority: "High",
          project: { _id: "p1", name: "DevTrack" },
        },
      ],
      pagination: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
    tasksApi.updateStatus.mockResolvedValueOnce({
      task: {
        _id: "t1",
        title: "Write unit tests",
        status: "Done",
        priority: "High",
        project: { _id: "p1", name: "DevTrack" },
      },
    });

    const { unmount } = render(
      <MemoryRouter>
        <Tasks />
      </MemoryRouter>
    );

    const statusSelects = await screen.findAllByLabelText("Status for Write unit tests");
    await user.selectOptions(statusSelects[0], "Done");

    await waitFor(() => {
      expect(tasksApi.updateStatus).toHaveBeenCalledWith("t1", "Done");
    });
    expect(await screen.findByText('Task marked as "Done".')).toBeInTheDocument();
    unmount();

    issuesApi.list.mockResolvedValueOnce({
      issues: [],
      pagination: {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });

    render(
      <MemoryRouter>
        <Issues />
      </MemoryRouter>
    );

    expect(await screen.findByText("No issues reported")).toBeInTheDocument();
  });
});
