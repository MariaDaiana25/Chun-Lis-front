import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import ListaDePartidas from "../pages/ListaDePartidas";

// Mock de los componentes hijos
vi.mock("../components/CrearPartidaButton", () => ({
  default: () => <button>Crear Partida</button>,
}));

vi.mock("../components/ItemList", () => ({
  default: () => <div data-testid="item-list">Lista de partidas</div>,
}));

const renderWithRouter = (component) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe("ListaDePartidas", () => {
  it("renderiza el título correctamente", () => {
    renderWithRouter(<ListaDePartidas />);
    
    expect(screen.getByText("Partidas disponibles")).toBeInTheDocument();
  });

  it("renderiza el botón de crear partida", () => {
    renderWithRouter(<ListaDePartidas />);
    
    expect(screen.getByRole("button", { name: /Crear Partida/i })).toBeInTheDocument();
  });

  it("renderiza el componente ItemList", () => {
    renderWithRouter(<ListaDePartidas />);
    
    expect(screen.getByTestId("item-list")).toBeInTheDocument();
    expect(screen.getByText("Lista de partidas")).toBeInTheDocument();
  });

  it("tiene la estructura correcta con clases CSS", () => {
    const { container } = renderWithRouter(<ListaDePartidas />);
    
    expect(container.querySelector(".lp-page")).toBeInTheDocument();
    expect(container.querySelector(".lp-container")).toBeInTheDocument();
    expect(container.querySelector(".lp-board")).toBeInTheDocument();
    expect(container.querySelector(".lp-board-header")).toBeInTheDocument();
    expect(container.querySelector(".lp-title")).toBeInTheDocument();
  });

  it("renderiza todos los elementos principales", () => {
    renderWithRouter(<ListaDePartidas />);
    
    // Título
    expect(screen.getByText("Partidas disponibles")).toBeInTheDocument();
    
    // Botón de crear
    expect(screen.getByRole("button", { name: /Crear Partida/i })).toBeInTheDocument();
    
    // Lista de partidas
    expect(screen.getByTestId("item-list")).toBeInTheDocument();
  });

  it("renderiza el componente sin errores", () => {
    expect(() => {
      renderWithRouter(<ListaDePartidas />);
    }).not.toThrow();
  });
});
