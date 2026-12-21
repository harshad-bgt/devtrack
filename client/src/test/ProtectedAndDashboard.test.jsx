import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import GuestRoute from "../components/GuestRoute";
import ProtectedRoute from "../components/ProtectedRoute";
import Dashboard from "../pages/Dashboard";
import { dashboardApi } from "../api/resources";

const mockAuth = {
  user: { name: "Alice Developer", email: "alice@example.com" },
  loading: false,
  isAuthenticated: true,
};

vi.mock("../context/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("../api/resources", () => ({
  dashboardApi: {
    getStats: vi.fn(),
  },
  projectsApi: {
    create: vi.fn(),
    update: vi.fn(),
  },
}));

describe("Route guards and Dashboard page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.loading = false;
    mockAuth.isAuthenticated = true;
    mockAuth.user = { name: "Alice Developer", email: "alice@example.com" };
  });

  it("shows spinner while checking auth state and redirects unauthenticated users to /login", () => {
    mockAuth.loading = true;
    mockAuth.isAuthenticated = false;

    const { rerender } = render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Protected Content</div>} />
          </Route>
          <Route path="/login" element={<div>Login View</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("status")).toHaveTextContent("Loading DevTrack...");

    mockAuth.loading = false;
    rerender(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Protected Content</div>} />
          </Route>
          <Route path="/login" element={<div>Login View</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Login View")).toBeInTheDocument();
  });

  it("redirects authenticated users away from guest routes to /dashboard", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<div>Login View</div>} />
          </Route>
          <Route path="/dashboard" element={<div>Dashboard View</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Dashboard View")).toBeInTheDocument();
  });

  it("handles loading, error retry, and rendered live statistics on Dashboard", async () => {
    const user = userEvent.setup();
    dashboardApi.getStats
      .mockRejectedValueOnce(new Error("Network offline"))
      .mockResolvedValueOnce({
        stats: {
          totalProjects: 2,
          activeProjects: 1,
          completedProjects: 1,
          totalTasks: 4,
          pendingTasks: 1,
          inProgressTasks: 1,
          completedTasks: 2,
          openIssues: 1,
          inProgressIssues: 0,
          resolvedIssues: 2,
          completionRate: 50,
        },
        recentProjects: [
          {
            _id: "p1",
            name: "DevTrack Core",
            status: "Active",
            priority: "High",
            taskStats: { total: 4, completed: 2 },
          },
        ],
        recentTasks: [
          {
            _id: "t1",
            title: "Add HttpOnly cookies",
            status: "Done",
            priority: "High",
            project: { name: "DevTrack Core" },
          },
        ],
      });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(screen.getByRole("status")).toHaveTextContent("Loading dashboard...");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Network offline");

    await user.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText("Hello, Alice Developer")).toBeInTheDocument();
    });
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("2 of 4 tasks completed")).toBeInTheDocument();
    expect(screen.getAllByText("DevTrack Core").length).toBeGreaterThan(0);
    expect(screen.getByText("Add HttpOnly cookies")).toBeInTheDocument();
  });

  it("renders empty states on Dashboard when user has no records", async () => {
    dashboardApi.getStats.mockResolvedValueOnce({
      stats: {
        totalProjects: 0,
        totalTasks: 0,
        pendingTasks: 0,
        inProgressTasks: 0,
        completedTasks: 0,
        completionRate: 0,
      },
      recentProjects: [],
      recentTasks: [],
    });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/No projects yet\. Create your first project/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/No tasks created yet/i)).toBeInTheDocument();
  });
});
