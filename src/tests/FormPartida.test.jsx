import { describe, it, expect, vi } from "vitest";

//  Mock de react-router-dom
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useNavigate: vi.fn() };
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FormPartida from "../pages/FormPartida.jsx";
import { useNavigate } from "react-router-dom";
import { gameService } from "../services/apiService.js";

// Mock de gameService
vi.mock("../services/apiService.js", () => ({
  gameService: {
    create: vi.fn(),
  },
}));

describe("FormPartida", () => {
  it("impide valores fuera de rango en jugadores", async () => {
    useNavigate.mockReturnValue(vi.fn());

    render(<FormPartida />);
    const nombreInput = screen.getByPlaceholderText(/Escribi tu nombre/i);
    const jugadoresInput = screen.getByText(/Cantidad de Jugadores/i);
    
    await userEvent.type(nombreInput, "juan");
    await userEvent.type(jugadoresInput, "10");
    await userEvent.click(screen.getByRole("button", { name: /continuar/i }));

    // Aunque el usuario intente poner 10, el input tiene max=6
    expect(screen.getByText(/La cantidad de jugadores debe estar entre 2 y 6/i)).toBeInTheDocument();
  });

    it("si pasa validaciones, navega a /lobby", async () => {
      const navigateMock = vi.fn();
      useNavigate.mockReturnValue(navigateMock);
      const fakeGame = { id: 123 };
      gameService.create.mockResolvedValue(fakeGame);
      
      render(<FormPartida />);
      await userEvent.type(screen.getByPlaceholderText(/Escribi tu nombre/i), "Ada");
      await userEvent.type(screen.getByRole("spinbutton"), "4");
      await userEvent.click(screen.getByRole("button", { name: /Continuar/i }));
  
      expect(navigateMock).toHaveBeenCalledWith(`/lobby/${fakeGame.id}`);
    });
});