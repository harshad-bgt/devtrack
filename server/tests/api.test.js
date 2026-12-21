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
let sessionA;
let sessionB;
let projectId;
let taskId;
let issueId;

const applySetCookies = (jar, response) => {
  const rawCookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [];

  for (const header of rawCookies) {
    const [pair, ...attrs] = header.split(";").map((part) => part.trim());
    const idx = pair.indexOf("=");
    if (idx <= 0) continue;
    const name = pair.slice(0, idx);
    const value = pair.slice(idx + 1);
    const isCleared =
      value === "" ||
      attrs.some(
        (attr) =>
          attr.toLowerCase() === "max-age=0" ||
          attr.toLowerCase().includes("1970")
      );
    if (isCleared) {
      jar.delete(name);
    } else {
      jar.set(name, value);
    }
  }
};

const createSessionClient = () => {
  const jar = new Map();

  const request = async (
    path,
    { method = "GET", body, headers: extraHeaders = {}, useCsrf = true } = {}
  ) => {
    const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
    if (isMutating && useCsrf && !jar.has("devtrack_csrf")) {
      const csrfRes = await fetch(`${baseUrl}/auth/csrf-token`);
      applySetCookies(jar, csrfRes);
    }

    const headers = { "Content-Type": "application/json", ...extraHeaders };
    if (jar.size > 0) {
      headers.Cookie = [...jar.entries()]
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    }
    if (isMutating && useCsrf && jar.has("devtrack_csrf")) {
      headers["X-CSRF-Token"] = jar.get("devtrack_csrf");
    }

    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    applySetCookies(jar, response);
    const data = await response.json().catch(() => ({}));
    return {
      status: response.status,
      data,
      setCookies:
        typeof response.headers.getSetCookie === "function"
          ? response.headers.getSetCookie()
          : [],
    };
  };

  return {
    request,
    getCookie: (name) => jar.get(name),
    snapshotCookies: () => new Map(jar),
  };
};

const apiRequest = async (path, options = {}) => {
  if (options.token) {
    return options.token.request(path, options);
  }
  const client = createSessionClient();
  return client.request(path, options);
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

  it("registers a new user, hides password and token, sets HttpOnly cookie, and rejects duplicates", async () => {
    sessionA = createSessionClient();
    const regA = await sessionA.request("/auth/register", {
      method: "POST",
      body: {
        name: "Alice Developer",
        email: "alice@example.com",
        password: "Password123!",
      },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.data.token, undefined);
    assert.equal(regA.data.user.password, undefined);
    assert.ok(sessionA.getCookie("devtrack_token"));
    const authCookieHeader = regA.setCookies.find((c) =>
      c.startsWith("devtrack_token=")
    );
    assert.ok(authCookieHeader?.includes("HttpOnly"));

    const dup = await apiRequest("/auth/register", {
      method: "POST",
      body: {
        name: "Alice Duplicate",
        email: "ALICE@example.com",
        password: "Password123!",
      },
    });
    assert.equal(dup.status, 409);

    sessionB = createSessionClient();
    const regB = await sessionB.request("/auth/register", {
      method: "POST",
      body: {
        name: "Bob Reviewer",
        email: "bob@example.com",
        password: "Password123!",
      },
    });
    assert.equal(regB.status, 201);
    assert.ok(sessionB.getCookie("devtrack_token"));
  });

  it("logs in valid credentials and rejects invalid credentials", async () => {
    const invalid = await apiRequest("/auth/login", {
      method: "POST",
      body: { email: "alice@example.com", password: "WrongPassword" },
    });
    assert.equal(invalid.status, 401);

    sessionA = createSessionClient();
    const valid = await sessionA.request("/auth/login", {
      method: "POST",
      body: { email: "alice@example.com", password: "Password123!" },
    });
    assert.equal(valid.status, 200);
    assert.equal(valid.data.token, undefined);
    assert.equal(valid.data.user.password, undefined);
    assert.ok(sessionA.getCookie("devtrack_token"));
  });

  it("supports project CRUD and validates dates", async () => {
    const badDates = await sessionA.request("/projects", {
      method: "POST",
      body: {
        name: "Bad Dates",
        startDate: "2026-06-10",
        deadline: "2026-06-01",
      },
    });
    assert.equal(badDates.status, 400);

    const created = await sessionA.request("/projects", {
      method: "POST",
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

    const list = await sessionA.request("/projects?search=Core&status=Active");
    assert.equal(list.status, 200);
    assert.equal(list.data.projects.length, 1);

    const updated = await sessionA.request(`/projects/${projectId}`, {
      method: "PUT",
      body: { name: "DevTrack Core v2", priority: "Medium" },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.project.name, "DevTrack Core v2");

    const invalidId = await sessionA.request("/projects/not-an-id");
    assert.equal(invalidId.status, 400);
  });

  it("supports task CRUD, status patch, and filtering", async () => {
    const created = await sessionA.request("/tasks", {
      method: "POST",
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

    const patched = await sessionA.request(`/tasks/${taskId}/status`, {
      method: "PATCH",
      body: { status: "Done" },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.task.status, "Done");

    const filtered = await sessionA.request(
      "/tasks?status=Done&search=integration"
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.tasks.length, 1);
  });

  it("supports issue CRUD, status patch, and filtering", async () => {
    const created = await sessionA.request("/issues", {
      method: "POST",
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

    const patched = await sessionA.request(`/issues/${issueId}/status`, {
      method: "PATCH",
      body: { status: "Resolved" },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.issue.status, "Resolved");

    const filtered = await sessionA.request(
      "/issues?severity=Critical&status=Resolved"
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.issues.length, 1);
  });

  it("computes real MongoDB dashboard stats", async () => {
    const dash = await sessionA.request("/dashboard");
    assert.equal(dash.status, 200);
    assert.equal(dash.data.stats.totalProjects, 1);
    assert.equal(dash.data.stats.totalTasks, 1);
    assert.equal(dash.data.stats.completedTasks, 1);
    assert.equal(dash.data.stats.completionRate, 100);
    assert.equal(dash.data.stats.resolvedIssues, 1);
  });

  it("enforces user ownership isolation across projects, tasks, and issues", async () => {
    assert.equal((await sessionB.request(`/projects/${projectId}`)).status, 404);
    assert.equal(
      (
        await sessionB.request(`/projects/${projectId}`, {
          method: "PUT",
          body: { name: "Unauthorized Edit" },
        })
      ).status,
      404
    );
    assert.equal(
      (
        await sessionB.request(`/projects/${projectId}`, {
          method: "DELETE",
        })
      ).status,
      404
    );
    assert.equal(
      (
        await sessionB.request("/tasks", {
          method: "POST",
          body: { title: "Cross-user task", project: projectId },
        })
      ).status,
      404
    );
    assert.equal((await sessionB.request(`/tasks/${taskId}`)).status, 404);
    assert.equal((await sessionB.request(`/issues/${issueId}`)).status, 404);
  });

  it("cascade deletes project tasks and issues when a project is deleted", async () => {
    const del = await sessionA.request(`/projects/${projectId}`, {
      method: "DELETE",
    });
    assert.equal(del.status, 200);

    assert.equal((await sessionA.request(`/tasks/${taskId}`)).status, 404);
    assert.equal((await sessionA.request(`/issues/${issueId}`)).status, 404);
  });

  it("invalidates JWT cookie on logout", async () => {
    const preLogoutToken = sessionA.getCookie("devtrack_token");
    assert.ok(preLogoutToken);

    const logoutRes = await sessionA.request("/auth/logout", {
      method: "POST",
    });
    assert.equal(logoutRes.status, 200);
    assert.equal(sessionA.getCookie("devtrack_token"), undefined);

    const replayedRes = await fetch(`${baseUrl}/auth/me`, {
      headers: {
        Cookie: `devtrack_token=${preLogoutToken}`,
      },
    });
    assert.equal(replayedRes.status, 401);
  });
});
