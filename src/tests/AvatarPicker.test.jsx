import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useNavigate: vi.fn() };
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AvatarPicker from "../components/AvatarPicker.jsx";
import { useNavigate } from "react-router-dom";

// --- CAMBIO (1): IMPORTAR LA IMAGEN ---
// (Ajusta la ruta si es necesario. Si tu test está en src/tests
// y la imagen en src/assets, esta ruta es correcta)
import detective from "../assets/papelsangre.jpg";

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks(); // Buena práctica
});

describe("AvatarPicker", () => {
  it("preselecciona desde localStorage si existe", () => {
    // --- CAMBIO (2): USA LA VARIABLE ---
    localStorage.setItem("avatar_url", detective); 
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

    // --- CAMBIO (3): USA LA VARIABLE ---
    expect(localStorage.getItem("avatar_url")).toBe(detective);
    expect(navigateMock).toHaveBeenCalledWith("/");
  });
});