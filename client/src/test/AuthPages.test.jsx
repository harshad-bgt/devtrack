import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Login from "../pages/Login";
import Register from "../pages/Register";

const mockAuth = {
  user: null,
  loading: false,
  isAuthenticated: false,
  sessionMessage: "",
  clearSessionMessage: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
};

vi.mock("../context/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

const renderWithRouter = (ui, initialEntry = "/login") =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={ui} />
        <Route path="/register" element={ui} />
        <Route path="/dashboard" element={<div>Dashboard Page</div>} />
      </Routes>
    </MemoryRouter>
  );

describe("Auth pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.sessionMessage = "";
  });

  it("displays session expiration notice and submits login credentials", async () => {
    const user = userEvent.setup();
    mockAuth.sessionMessage = "Your session has expired. Please sign in again.";
    mockAuth.login.mockResolvedValueOnce({ user: { name: "Alice" } });

    renderWithRouter(<Login />, "/login");

    expect(
      screen.getByText("Your session has expired. Please sign in again.")
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(mockAuth.login).toHaveBeenCalledWith({
        email: "alice@example.com",
        password: "Password123!",
      });
    });
    expect(await screen.findByText("Dashboard Page")).toBeInTheDocument();
  });

  it("displays API error message when login fails", async () => {
    const user = userEvent.setup();
    mockAuth.login.mockRejectedValueOnce({
      response: { data: { message: "Invalid email or password" } },
    });

    renderWithRouter(<Login />, "/login");

    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "WrongPass!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password"
    );
  });

  it("validates mismatched passwords on Register and submits valid signup", async () => {
    const user = userEvent.setup();
    mockAuth.register.mockResolvedValueOnce({ user: { name: "Bob" } });

    renderWithRouter(<Register />, "/register");

    await user.type(screen.getByLabelText(/full name/i), "Bob Reviewer");
    await user.type(screen.getByLabelText(/email address/i), "bob@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "Password123!");
    await user.type(screen.getByLabelText(/confirm password/i), "Mismatch123!");

    fireEvent.submit(screen.getByRole("button", { name: /create account/i }).closest("form"));
    expect(screen.getByRole("alert")).toHaveTextContent("Passwords do not match.");
    expect(mockAuth.register).not.toHaveBeenCalled();

    const confirmInput = screen.getByLabelText(/confirm password/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, "Password123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(mockAuth.register).toHaveBeenCalledWith({
        name: "Bob Reviewer",
        email: "bob@example.com",
        password: "Password123!",
      });
    });
    expect(await screen.findByText("Dashboard Page")).toBeInTheDocument();
  });
});
