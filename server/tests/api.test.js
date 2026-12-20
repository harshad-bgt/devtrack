import "dotenv/config";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import mongoose from "mongoose";
import app from "../src/app.js";
import User from "../src/models/User.js";
import Project from "../src/models/Project.js";
import Task from "../src/models/Task.js";
import Issue from "../src/models/Issue.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "devtrack-test-secret-key";

const TEST_URI = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI;
const TEST_DB_NAME = "devtrack_automated_test";

let server;
let baseUrl;
let tokenA;
let tokenB;
let projectId;
let taskId;
let issueId;

const apiRequest = async (path, { method = "GET", token, body } = {}) => {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
};

describe("DevTrack API Integration Tests", () => {
  before(async () => {
    if (!TEST_URI) {
      throw new Error(
        "MONGODB_URI or TEST_MONGODB_URI must be configured to run backend tests."
      );
    }

    // Use a dedicated test database name so existing MongoDB Atlas data is untouched
    await mongoose.connect(TEST_URI, { dbName: TEST_DB_NAME });

    await Promise.all([
      User.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
      Issue.deleteMany({}),
    ]);

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        User.deleteMany({}),
        Project.deleteMany({}),
        Task.deleteMany({}),
        Issue.deleteMany({}),
      ]);
      await mongoose.disconnect();
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("GET /api/health returns healthy database status", async () => {
    const res = await apiRequest("/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.database, "connected");
  });

  it("rejects unauthenticated requests to protected routes", async () => {
    for (const path of ["/auth/me", "/dashboard", "/projects", "/tasks", "/issues"]) {
      const res = await apiRequest(path);
      assert.equal(res.status, 401);
    }
  });

  it("registers a new user, hides password, and rejects duplicate emails", async () => {
    const regA = await apiRequest("/auth/register", {
      method: "POST",
      body: {
        name: "Alice Developer",
        email: "alice@example.com",
        password: "Password123!",
      },
    });
    assert.equal(regA.status, 201);
    assert.ok(regA.data.token);
    assert.equal(regA.data.user.password, undefined);
    tokenA = regA.data.token;

    const dup = await apiRequest("/auth/register", {
      method: "POST",
      body: {
        name: "Alice Duplicate",
        email: "ALICE@example.com",
        password: "Password123!",
      },
    });
    assert.equal(dup.status, 409);

    const regB = await apiRequest("/auth/register", {
      method: "POST",
      body: {
        name: "Bob Reviewer",
        email: "bob@example.com",
        password: "Password123!",
      },
    });
    assert.equal(regB.status, 201);
    tokenB = regB.data.token;
  });

  it("logs in valid credentials and rejects invalid credentials", async () => {
    const invalid = await apiRequest("/auth/login", {
      method: "POST",
      body: { email: "alice@example.com", password: "WrongPassword" },
    });
    assert.equal(invalid.status, 401);

    const valid = await apiRequest("/auth/login", {
      method: "POST",
      body: { email: "alice@example.com", password: "Password123!" },
    });
    assert.equal(valid.status, 200);
    assert.ok(valid.data.token);
    assert.equal(valid.data.user.password, undefined);
    tokenA = valid.data.token;
  });

  it("supports project CRUD and validates dates", async () => {
    const badDates = await apiRequest("/projects", {
      method: "POST",
      token: tokenA,
      body: {
        name: "Bad Dates",
        startDate: "2026-06-10",
        deadline: "2026-06-01",
      },
    });
    assert.equal(badDates.status, 400);

    const created = await apiRequest("/projects", {
      method: "POST",
      token: tokenA,
      body: {
        name: "DevTrack Core",
        description: "Core API and UI",
        startDate: "2026-01-01",
        deadline: "2026-06-30",
        status: "Active",
        priority: "High",
      },
    });
    assert.equal(created.status, 201);
    projectId = created.data.project._id;

    const list = await apiRequest("/projects?search=Core&status=Active", {
      token: tokenA,
    });
    assert.equal(list.status, 200);
    assert.equal(list.data.projects.length, 1);

    const updated = await apiRequest(`/projects/${projectId}`, {
      method: "PUT",
      token: tokenA,
      body: { name: "DevTrack Core v2", priority: "Medium" },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.project.name, "DevTrack Core v2");

    const invalidId = await apiRequest("/projects/not-an-id", { token: tokenA });
    assert.equal(invalidId.status, 400);
  });

  it("supports task CRUD, status patch, and filtering", async () => {
    const created = await apiRequest("/tasks", {
      method: "POST",
      token: tokenA,
      body: {
        title: "Write API integration tests",
        description: "Cover auth and CRUD",
        project: projectId,
        status: "Todo",
        priority: "High",
      },
    });
    assert.equal(created.status, 201);
    taskId = created.data.task._id;

    const patched = await apiRequest(`/tasks/${taskId}/status`, {
      method: "PATCH",
      token: tokenA,
      body: { status: "Done" },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.task.status, "Done");

    const filtered = await apiRequest("/tasks?status=Done&search=integration", {
      token: tokenA,
    });
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.tasks.length, 1);
  });

  it("supports issue CRUD, status patch, and filtering", async () => {
    const created = await apiRequest("/issues", {
      method: "POST",
      token: tokenA,
      body: {
        title: "Session expires too quickly",
        description: "Steps to reproduce",
        project: projectId,
        severity: "Critical",
        status: "Open",
      },
    });
    assert.equal(created.status, 201);
    issueId = created.data.issue._id;

    const patched = await apiRequest(`/issues/${issueId}/status`, {
      method: "PATCH",
      token: tokenA,
      body: { status: "Resolved" },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.issue.status, "Resolved");

    const filtered = await apiRequest("/issues?severity=Critical&status=Resolved", {
      token: tokenA,
    });
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.issues.length, 1);
  });

  it("computes real MongoDB dashboard stats", async () => {
    const dash = await apiRequest("/dashboard", { token: tokenA });
    assert.equal(dash.status, 200);
    assert.equal(dash.data.stats.totalProjects, 1);
    assert.equal(dash.data.stats.totalTasks, 1);
    assert.equal(dash.data.stats.completedTasks, 1);
    assert.equal(dash.data.stats.completionRate, 100);
    assert.equal(dash.data.stats.resolvedIssues, 1);
  });

  it("enforces user ownership isolation across projects, tasks, and issues", async () => {
    assert.equal(
      (await apiRequest(`/projects/${projectId}`, { token: tokenB })).status,
      404
    );
    assert.equal(
      (
        await apiRequest(`/projects/${projectId}`, {
          method: "PUT",
          token: tokenB,
          body: { name: "Unauthorized Edit" },
        })
      ).status,
      404
    );
    assert.equal(
      (
        await apiRequest(`/projects/${projectId}`, {
          method: "DELETE",
          token: tokenB,
        })
      ).status,
      404
    );
    assert.equal(
      (
        await apiRequest("/tasks", {
          method: "POST",
          token: tokenB,
          body: { title: "Cross-user task", project: projectId },
        })
      ).status,
      404
    );
    assert.equal(
      (await apiRequest(`/tasks/${taskId}`, { token: tokenB })).status,
      404
    );
    assert.equal(
      (await apiRequest(`/issues/${issueId}`, { token: tokenB })).status,
      404
    );
  });

  it("cascade deletes project tasks and issues when a project is deleted", async () => {
    const del = await apiRequest(`/projects/${projectId}`, {
      method: "DELETE",
      token: tokenA,
    });
    assert.equal(del.status, 200);

    assert.equal(
      (await apiRequest(`/tasks/${taskId}`, { token: tokenA })).status,
      404
    );
    assert.equal(
      (await apiRequest(`/issues/${issueId}`, { token: tokenA })).status,
      404
    );
  });

  it("invalidates JWT on logout", async () => {
    const logoutRes = await apiRequest("/auth/logout", {
      method: "POST",
      token: tokenA,
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await apiRequest("/auth/me", { token: tokenA });
    assert.equal(afterLogout.status, 401);
  });
});
