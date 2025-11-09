import { vi, describe, it, expect } from "vitest";

// 1) Mockear el módulo ANTES de importar el componente
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useNavigate: vi.fn() };
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RegistroJugador from "../pages/RegistroJugador.jsx";
import { useNavigate } from "react-router-dom";
import { playerService } from "../services/playerService.js"

vi.mock("../services/playerService.js", () => ({
  playerService: {
    register: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

describe("RegistroJugador", () => {
  it("muestra error si nombre o fecha están vacíos", async () => {
    useNavigate.mockReturnValue(vi.fn());

    render(<RegistroJugador />);
    await userEvent.click(screen.getByRole("button", { name: /siguiente/i }));

    expect(
      screen.getByText(/completá tu nombre y fecha de nacimiento/i)
    ).toBeInTheDocument();
  });

  it("rechaza fecha futura", async () => {
    useNavigate.mockReturnValue(vi.fn());

    render(<RegistroJugador />);
    await userEvent.type(screen.getByPlaceholderText(/escribí tu nombre/i), "Ada");
    const mañana = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    await userEvent.type(screen.getByLabelText(/fecha de nacimiento/i), mañana);
    await userEvent.click(screen.getByRole("button", { name: /siguiente/i }));

    expect(screen.getByText(/no puede ser en el futuro/i)).toBeInTheDocument();
  });

  it("rechaza fecha demasiado antigua", async () => {
    useNavigate.mockReturnValue(vi.fn());

    render(<RegistroJugador />);
    await userEvent.type(screen.getByPlaceholderText(/escribí tu nombre/i), "Ada");
    const muyAntigua = new Date(); muyAntigua.setFullYear(muyAntigua.getFullYear() - 150);
    await userEvent.type(screen.getByLabelText(/fecha de nacimiento/i), muyAntigua.toISOString().slice(0, 10));
    await userEvent.click(screen.getByRole("button", { name: /siguiente/i }));

    expect(screen.getByText(/no puede ser tan antigua/i)).toBeInTheDocument();
  });

  it("si pasa validaciones, navega a /listarpartida", async () => {
    const navigateMock = vi.fn();
    useNavigate.mockReturnValue(navigateMock);
    const fakePlayer = { id: 1, name: "Ada" };
    playerService.register.mockResolvedValue(fakePlayer);

    render(<RegistroJugador />);
    await userEvent.type(screen.getByPlaceholderText(/escribí tu nombre/i), "Ada");
    await userEvent.type(screen.getByLabelText(/fecha de nacimiento/i), "2000-01-01");
    await userEvent.click(screen.getByRole("button", { name: /siguiente/i }));

    expect(navigateMock).toHaveBeenCalledWith("/listarpartida");
  });
});
