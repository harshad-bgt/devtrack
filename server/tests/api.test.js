import "dotenv/config";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import app, { createApp } from "../src/app.js";
import User from "../src/models/User.js";
import Project from "../src/models/Project.js";
import Task from "../src/models/Task.js";
import Issue from "../src/models/Issue.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "devtrack-test-secret-key-with-at-least-32-chars";

const TEST_URI = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI;
const TEST_DB_NAME =
  process.env.TEST_MONGODB_DB_NAME || "devtrack_automated_test";

const FORBIDDEN_DB_NAMES = new Set([
  "devtrack",
  "prod",
  "production",
  "main",
  "admin",
  "local",
  "config",
]);

const assertSafeTestDatabase = () => {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("Refusing destructive test setup outside NODE_ENV=test");
  }

  if (
    !TEST_DB_NAME ||
    !TEST_DB_NAME.endsWith("_test") ||
    FORBIDDEN_DB_NAMES.has(TEST_DB_NAME.toLowerCase())
  ) {
    throw new Error(
      `Unsafe test database name "${TEST_DB_NAME}". Test database must end with "_test".`
    );
  }
};

const clearTestCollections = async () => {
  assertSafeTestDatabase();
  if (mongoose.connection.name !== TEST_DB_NAME) {
    throw new Error(
      `Safety stop: connected database "${mongoose.connection.name}" does not match "${TEST_DB_NAME}".`
    );
  }

  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Task.deleteMany({}),
    Issue.deleteMany({}),
  ]);
};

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

const createSessionClient = (targetBaseUrl = baseUrl) => {
  const jar = new Map();

  const request = async (
    path,
    {
      method = "GET",
      body,
      rawBody,
      headers: extraHeaders = {},
      useCsrf = true,
    } = {}
  ) => {
    const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
    if (isMutating && useCsrf && !jar.has("devtrack_csrf")) {
      const csrfRes = await fetch(`${targetBaseUrl}/auth/csrf-token`);
      applySetCookies(jar, csrfRes);
    }

    const headers = { "Content-Type": "application/json", ...extraHeaders };
    if (jar.size > 0) {
      headers.Cookie = [...jar.entries()]
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    }
    if (isMutating && useCsrf && jar.has("devtrack_csrf") && !headers["X-CSRF-Token"]) {
      headers["X-CSRF-Token"] = jar.get("devtrack_csrf");
    }

    const payload =
      rawBody !== undefined
        ? rawBody
        : body !== undefined
          ? JSON.stringify(body)
          : undefined;

    const response = await fetch(`${targetBaseUrl}${path}`, {
      method,
      headers,
      body: payload,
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
  };
};

const apiRequest = async (path, options = {}) => {
  const client = createSessionClient();
  return client.request(path, options);
};

describe("DevTrack API Integration Tests", () => {
  before(async () => {
    assertSafeTestDatabase();

    if (!TEST_URI) {
      throw new Error(
        "MONGODB_URI or TEST_MONGODB_URI must be configured to run backend tests."
      );
    }

    await mongoose.connect(TEST_URI, { dbName: TEST_DB_NAME });
    await clearTestCollections();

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
      await clearTestCollections();
      await mongoose.disconnect();
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("returns welcome and healthy database status", async () => {
    const rootRes = await fetch(baseUrl.replace(/\/api$/, "/"));
    assert.equal(rootRes.status, 200);

    const res = await apiRequest("/health");
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.equal(res.data.database, "connected");
  });

  it("rejects unauthenticated and expired JWT requests to protected routes", async () => {
    for (const path of ["/auth/me", "/dashboard", "/projects", "/tasks", "/issues"]) {
      const res = await apiRequest(path);
      assert.equal(res.status, 401);
    }

    const fakeUserId = new mongoose.Types.ObjectId().toString();
    const expiredToken = jwt.sign(
      { userId: fakeUserId, tokenVersion: 0 },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: `devtrack_token=${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);
  });

  it("registers a new user, hides password/token, sets HttpOnly cookie, and validates input", async () => {
    const badInput = await apiRequest("/auth/register", {
      method: "POST",
      body: { name: "Al", email: "invalid-email", password: "short" },
    });
    assert.equal(badInput.status, 400);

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
    assert.ok(regA.data.user.createdAt);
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

  it("enforces CSRF protection, rejects NoSQL operators, and rejects malformed JSON", async () => {
    const missingCsrf = await sessionA.request("/projects", {
      method: "POST",
      useCsrf: false,
      body: { name: "Blocked Without CSRF" },
    });
    assert.equal(missingCsrf.status, 403);

    const mismatchedCsrf = await sessionA.request("/projects", {
      method: "POST",
      headers: { "X-CSRF-Token": "0".repeat(64) },
      body: { name: "Blocked Wrong CSRF" },
    });
    assert.equal(mismatchedCsrf.status, 403);

    const operatorInjection = await sessionA.request("/auth/login", {
      method: "POST",
      body: { email: { $ne: "" }, password: "Password123!" },
    });
    assert.equal(operatorInjection.status, 400);

    const malformedJson = await sessionA.request("/projects", {
      method: "POST",
      rawBody: '{"name": "broken"',
    });
    assert.equal(malformedJson.status, 400);
  });

  it("logs in valid credentials, rejects invalid credentials, updates profile, and rotates tokenVersion on password change", async () => {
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

    const badProfile = await sessionA.request("/auth/profile", {
      method: "PUT",
      body: { name: "A" },
    });
    assert.equal(badProfile.status, 400);

    const profileUpdate = await sessionA.request("/auth/profile", {
      method: "PUT",
      body: { name: "Alice Updated" },
    });
    assert.equal(profileUpdate.status, 200);
    assert.equal(profileUpdate.data.user.name, "Alice Updated");

    const samePassword = await sessionA.request("/auth/password", {
      method: "PUT",
      body: {
        currentPassword: "Password123!",
        newPassword: "Password123!",
      },
    });
    assert.equal(samePassword.status, 400);

    const wrongCurrent = await sessionA.request("/auth/password", {
      method: "PUT",
      body: {
        currentPassword: "WrongPassword!",
        newPassword: "NewPassword456!",
      },
    });
    assert.equal(wrongCurrent.status, 401);

    const preChangeToken = sessionA.getCookie("devtrack_token");
    const changed = await sessionA.request("/auth/password", {
      method: "PUT",
      body: {
        currentPassword: "Password123!",
        newPassword: "NewPassword456!",
      },
    });
    assert.equal(changed.status, 200);

    const staleRes = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: `devtrack_token=${preChangeToken}` },
    });
    assert.equal(staleRes.status, 401);

    const freshRes = await sessionA.request("/auth/me");
    assert.equal(freshRes.status, 200);
  });

  it("supports project CRUD, strict calendar date validation, and nested project details", async () => {
    const badDates = await sessionA.request("/projects", {
      method: "POST",
      body: {
        name: "Bad Dates",
        startDate: "2026-06-10",
        deadline: "2026-06-01",
      },
    });
    assert.equal(badDates.status, 400);

    const rolloverDate = await sessionA.request("/projects", {
      method: "POST",
      body: {
        name: "Rollover Date",
        deadline: "2026-02-30",
      },
    });
    assert.equal(rolloverDate.status, 400);

    const created = await sessionA.request("/projects", {
      method: "POST",
      body: {
        name: "DevTrack Core (v2)",
        description: "Core API and UI",
        startDate: "2026-01-01",
        deadline: "2026-06-30",
        status: "Active",
        priority: "High",
      },
    });
    assert.equal(created.status, 201);
    projectId = created.data.project._id;

    const details = await sessionA.request(`/projects/${projectId}`);
    assert.equal(details.status, 200);
    assert.equal(details.data.project.name, "DevTrack Core (v2)");
    assert.ok(Array.isArray(details.data.tasks));
    assert.ok(Array.isArray(details.data.issues));

    const regexSearch = await sessionA.request("/projects?search=(v2)&status=Active");
    assert.equal(regexSearch.status, 200);
    assert.equal(regexSearch.data.projects.length, 1);

    const updated = await sessionA.request(`/projects/${projectId}`, {
      method: "PUT",
      body: { name: "DevTrack Core v2", priority: "Medium" },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.project.name, "DevTrack Core v2");

    const invalidId = await sessionA.request("/projects/not-an-id");
    assert.equal(invalidId.status, 400);
  });

  it("supports task CRUD, status patch, filtering, and filter validation", async () => {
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

    const fetched = await sessionA.request(`/tasks/${taskId}`);
    assert.equal(fetched.status, 200);
    assert.equal(fetched.data.task.title, "Write API integration tests");

    const updated = await sessionA.request(`/tasks/${taskId}`, {
      method: "PUT",
      body: { title: "Write comprehensive API tests", priority: "Medium" },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.task.priority, "Medium");

    const patched = await sessionA.request(`/tasks/${taskId}/status`, {
      method: "PATCH",
      body: { status: "Done" },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.task.status, "Done");

    const filtered = await sessionA.request(
      "/tasks?status=Done&search=comprehensive"
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.tasks.length, 1);

    const badStatusFilter = await sessionA.request("/tasks?status=InvalidStatus");
    assert.equal(badStatusFilter.status, 400);

    const extraTask = await sessionA.request("/tasks", {
      method: "POST",
      body: { title: "Temporary task to delete", project: projectId },
    });
    assert.equal(extraTask.status, 201);

    const deleted = await sessionA.request(`/tasks/${extraTask.data.task._id}`, {
      method: "DELETE",
    });
    assert.equal(deleted.status, 200);
  });

  it("supports issue CRUD, status patch, filtering, and deletion", async () => {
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

    const fetched = await sessionA.request(`/issues/${issueId}`);
    assert.equal(fetched.status, 200);

    const updated = await sessionA.request(`/issues/${issueId}`, {
      method: "PUT",
      body: { title: "Session expiry issue fixed", severity: "High" },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.issue.severity, "High");

    const patched = await sessionA.request(`/issues/${issueId}/status`, {
      method: "PATCH",
      body: { status: "Resolved" },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.issue.status, "Resolved");

    const filtered = await sessionA.request(
      "/issues?severity=High&status=Resolved"
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.issues.length, 1);

    const extraIssue = await sessionA.request("/issues", {
      method: "POST",
      body: { title: "Temporary bug", project: projectId },
    });
    assert.equal(extraIssue.status, 201);

    const deleted = await sessionA.request(`/issues/${extraIssue.data.issue._id}`, {
      method: "DELETE",
    });
    assert.equal(deleted.status, 200);
  });

  it("supports pagination, deterministic sorting, and parameter validation", async () => {
    const p2 = await sessionA.request("/projects", {
      method: "POST",
      body: { name: "Alpha Project", status: "Planning", priority: "Low" },
    });
    const p3 = await sessionA.request("/projects", {
      method: "POST",
      body: { name: "Zeta Project", status: "Completed", priority: "Medium" },
    });
    assert.equal(p2.status, 201);
    assert.equal(p3.status, 201);

    const page1 = await sessionA.request(
      "/projects?page=1&limit=2&sortBy=name&sortOrder=asc"
    );
    assert.equal(page1.status, 200);
    assert.equal(page1.data.projects.length, 2);
    assert.equal(page1.data.projects[0].name, "Alpha Project");
    assert.equal(page1.data.pagination.page, 1);
    assert.equal(page1.data.pagination.limit, 2);
    assert.equal(page1.data.pagination.total, 3);
    assert.equal(page1.data.pagination.totalPages, 2);
    assert.equal(page1.data.pagination.hasNextPage, true);
    assert.equal(page1.data.pagination.hasPrevPage, false);

    const page2 = await sessionA.request(
      "/projects?page=2&limit=2&sortBy=name&sortOrder=asc"
    );
    assert.equal(page2.status, 200);
    assert.equal(page2.data.projects.length, 1);
    assert.equal(page2.data.projects[0].name, "Zeta Project");
    assert.equal(page2.data.pagination.hasNextPage, false);
    assert.equal(page2.data.pagination.hasPrevPage, true);

    assert.equal((await sessionA.request("/projects?page=0")).status, 400);
    assert.equal((await sessionA.request("/projects?sortBy=__proto__")).status, 400);
    assert.equal((await sessionA.request("/projects?sortBy=invalidField")).status, 400);

    await sessionA.request(`/projects/${p2.data.project._id}`, { method: "DELETE" });
    await sessionA.request(`/projects/${p3.data.project._id}`, { method: "DELETE" });
  });

  it("computes real MongoDB dashboard stats", async () => {
    const dash = await sessionA.request("/dashboard");
    assert.equal(dash.status, 200);
    assert.equal(dash.data.stats.totalProjects, 1);
    assert.equal(dash.data.stats.totalTasks, 1);
    assert.equal(dash.data.stats.completedTasks, 1);
    assert.equal(dash.data.stats.completionRate, 100);
    assert.equal(dash.data.stats.resolvedIssues, 1);
    assert.equal(dash.data.recentProjects.length, 1);
    assert.equal(dash.data.recentTasks.length, 1);
    assert.equal(dash.data.recentIssues.length, 1);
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
    assert.equal(
      (
        await sessionB.request("/issues", {
          method: "POST",
          body: { title: "Cross-user issue", project: projectId },
        })
      ).status,
      404
    );
    assert.equal((await sessionB.request(`/tasks/${taskId}`)).status, 404);
    assert.equal((await sessionB.request(`/issues/${issueId}`)).status, 404);

    // Verify User B cannot reassign their own task onto User A's project
    const bobProject = await sessionB.request("/projects", {
      method: "POST",
      body: { name: "Bob Owned Project" },
    });
    const bobTask = await sessionB.request("/tasks", {
      method: "POST",
      body: { title: "Bob Task", project: bobProject.data.project._id },
    });
    const hijackTask = await sessionB.request(`/tasks/${bobTask.data.task._id}`, {
      method: "PUT",
      body: { project: projectId },
    });
    assert.equal(hijackTask.status, 404);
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

  it("enforces authentication rate limiting (429) on repeated login attempts", async () => {
    const limitedApp = createApp({ authRateLimitMax: 2 });
    let limitedServer;
    let limitedBaseUrl;

    await new Promise((resolve) => {
      limitedServer = limitedApp.listen(0, () => {
        const { port } = limitedServer.address();
        limitedBaseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });

    try {
      const client = createSessionClient(limitedBaseUrl);
      const attempt1 = await client.request("/auth/login", {
        method: "POST",
        body: { email: "nobody@example.com", password: "WrongPassword" },
      });
      assert.equal(attempt1.status, 401);

      const attempt2 = await client.request("/auth/login", {
        method: "POST",
        body: { email: "nobody@example.com", password: "WrongPassword" },
      });
      assert.equal(attempt2.status, 401);

      const attempt3 = await client.request("/auth/login", {
        method: "POST",
        body: { email: "nobody@example.com", password: "WrongPassword" },
      });
      assert.equal(attempt3.status, 429);
    } finally {
      await new Promise((resolve) => limitedServer.close(resolve));
    }
  });
});
