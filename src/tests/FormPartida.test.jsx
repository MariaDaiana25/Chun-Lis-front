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
  beforeEach(() => {
    // Mock localStorage con player_id
    const store = { player_id: '1' };
    global.localStorage = {
      getItem: vi.fn((key) => store[key] || null),
      setItem: vi.fn((key, value) => { store[key] = value; }),
      clear: vi.fn(() => { Object.keys(store).forEach(key => delete store[key]); }),
    };
  });

  it("renderiza el formulario con select de jugadores", () => {
    useNavigate.mockReturnValue(vi.fn());
    render(<FormPartida />);
    
    expect(screen.getByText(/Crear Partida/i)).toBeInTheDocument();
    expect(screen.getByText(/Nombre de la partida/i)).toBeInTheDocument();
    expect(screen.getByText(/Cantidad de Jugadores/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeInTheDocument(); // El select
  });

  it("renderiza checkbox de contraseña", () => {
    useNavigate.mockReturnValue(vi.fn());
    render(<FormPartida />);
    
    expect(screen.getByText(/¿Contraseña?/i)).toBeInTheDocument();
  });

  it("muestra input de contraseña cuando se marca el checkbox", async () => {
    useNavigate.mockReturnValue(vi.fn());
    render(<FormPartida />);
    
    const checkbox = screen.getByRole('checkbox');
    await userEvent.click(checkbox);
    
    expect(screen.getByPlaceholderText(/Ingresa una contraseña/i)).toBeInTheDocument();
  });

  it("muestra error si se marca contraseña pero no se ingresa", async () => {
    useNavigate.mockReturnValue(vi.fn());
    render(<FormPartida />);
    
    const checkbox = screen.getByRole('checkbox');
    await userEvent.click(checkbox);
    await userEvent.click(screen.getByRole("button", { name: /Continuar/i }));
    
    expect(screen.getByText(/Debes ingresar una contraseña/i)).toBeInTheDocument();
  });

  it("crea partida sin contraseña correctamente", async () => {
    const navigateMock = vi.fn();
    useNavigate.mockReturnValue(navigateMock);
    const fakeGame = { id: '123abc' };
    gameService.create.mockResolvedValue(fakeGame);
    
    render(<FormPartida />);
    
    const select = screen.getByRole('combobox');
    await userEvent.selectOptions(select, '4');
    await userEvent.click(screen.getByRole("button", { name: /Continuar/i }));

    expect(gameService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        player_id: 1,
        max_players: 4,
        private: false,
        password: null
      })
    );
    expect(navigateMock).toHaveBeenCalledWith(`/lobby/${fakeGame.id}`);
  });

  it("crea partida con contraseña correctamente", async () => {
    const navigateMock = vi.fn();
    useNavigate.mockReturnValue(navigateMock);
    const fakeGame = { id: '456def' };
    gameService.create.mockResolvedValue(fakeGame);
    
    render(<FormPartida />);
    
    const checkbox = screen.getByRole('checkbox');
    await userEvent.click(checkbox);
    
    const passwordInput = screen.getByPlaceholderText(/Ingresa una contraseña/i);
    await userEvent.type(passwordInput, 'micontraseña123');
    
    const select = screen.getByRole('combobox');
    await userEvent.selectOptions(select, '5');
    
    await userEvent.click(screen.getByRole("button", { name: /Continuar/i }));

    expect(gameService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        player_id: 1,
        max_players: 5,
        private: false,
        password: 'micontraseña123'
      })
    );
    expect(navigateMock).toHaveBeenCalledWith(`/lobby/${fakeGame.id}`);
  });
});