import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useNavigate: vi.fn() };
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AvatarPicker from "../components/AvatarPicker.jsx";
import { useNavigate } from "react-router-dom";

beforeEach(() => localStorage.clear());

describe("AvatarPicker", () => {
  it("preselecciona desde localStorage si existe", () => {
    localStorage.setItem("avatar_url", "papelsangre.jpg"); // coincide con detective
    useNavigate.mockReturnValue(vi.fn());

    render(<AvatarPicker />);

    const img = screen.getByRole("img", { name: /detective/i });
    const btn = img.closest("button");
    expect(btn).toHaveAttribute("aria-selected", "true");
  });

  it("guarda el avatar elegido y navega al confirmar", async () => {
    const navigateMock = vi.fn();
    useNavigate.mockReturnValue(navigateMock);

    render(<AvatarPicker />);

    const imgDetective = screen.getByRole("img", { name: /detective/i });
    await userEvent.click(imgDetective.closest("button"));
    await userEvent.click(screen.getByRole("button", { name: /usar avatar/i }));

    expect(localStorage.getItem("avatar_url")).toBe("papelsangre.jpg");
    expect(navigateMock).toHaveBeenCalledWith("/");
  });
});