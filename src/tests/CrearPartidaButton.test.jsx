import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CrearPartidaButton from "../components/CrearPartidaButton.jsx";
import { useNavigate } from "react-router-dom";

// Mock de react-router-dom
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: vi.fn(),
  };
});

describe("CrearPartidaButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza el botón correctamente", () => {
    useNavigate.mockReturnValue(vi.fn());

    render(<CrearPartidaButton />);

    expect(screen.getByText(/Crear Partida/i)).toBeInTheDocument();
    expect(screen.getByText(/\+/)).toBeInTheDocument();
  });

  it("navega a /partida cuando se hace clic", async () => {
    const mockNavigate = vi.fn();
    useNavigate.mockReturnValue(mockNavigate);

    render(<CrearPartidaButton />);

    const button = screen.getByRole("button", { name: /Crear Partida/i });
    await userEvent.click(button);

    expect(mockNavigate).toHaveBeenCalledWith("/partida");
  });

  it("ejecuta onClick si se proporciona", async () => {
    const mockNavigate = vi.fn();
    const mockOnClick = vi.fn();
    useNavigate.mockReturnValue(mockNavigate);

    render(<CrearPartidaButton onClick={mockOnClick} />);

    const button = screen.getByRole("button", { name: /Crear Partida/i });
    await userEvent.click(button);

    expect(mockOnClick).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith("/partida");
  });

  it("está deshabilitado cuando disabled=true", () => {
    useNavigate.mockReturnValue(vi.fn());

    render(<CrearPartidaButton disabled={true} />);

    const button = screen.getByRole("button", { name: /Crear Partida/i });
    expect(button).toBeDisabled();
  });

  it("tiene el atributo title correcto", () => {
    useNavigate.mockReturnValue(vi.fn());

    render(<CrearPartidaButton />);

    const button = screen.getByRole("button", { name: /Crear Partida/i });
    expect(button).toHaveAttribute("title", "Crear nueva partida");
  });
});
