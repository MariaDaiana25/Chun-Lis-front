import { render, screen } from "@testing-library/react";
import { describe, it, expect, beforeEach } from "vitest";
import "@testing-library/jest-dom";
import OpponentBox from "./OpponentBox";

describe("OpponentBox - Social Disgrace", () => {
  const basePlayer = {
    id: 2,
    name: "Opponent Player",
    secrets: [{ revealed: false }, { revealed: false }, { revealed: false }],
  };

  beforeEach(() => {
    // Limpiar cualquier mock previo
  });

  describe("Emoji de desgracia social", () => {
    it("muestra emoji 🥲 cuando el jugador está en desgracia social", () => {
      const playerInDisgrace = {
        ...basePlayer,
        is_in_social_disgrace: true,
      };

      render(
        <OpponentBox
          player={playerInDisgrace}
          index={0}
          isCurrentTurn={false}
          isMurderer={false}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      // Verificar que el nombre incluye el emoji
      const nameElement = screen.getByText(/🥲.*Opponent Player/);
      expect(nameElement).toBeInTheDocument();
    });

    it("muestra emoji 🥲 cuando el jugador tiene la propiedad alternativa in_social_disgrace", () => {
      const playerInDisgrace = {
        ...basePlayer,
        in_social_disgrace: true,
      };

      render(
        <OpponentBox
          player={playerInDisgrace}
          index={0}
          isCurrentTurn={false}
          isMurderer={false}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      const nameElement = screen.getByText(/🥲.*Opponent Player/);
      expect(nameElement).toBeInTheDocument();
    });

    it("NO muestra emoji cuando el jugador NO está en desgracia social", () => {
      const normalPlayer = {
        ...basePlayer,
        is_in_social_disgrace: false,
      };

      render(
        <OpponentBox
          player={normalPlayer}
          index={0}
          isCurrentTurn={false}
          isMurderer={false}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      // El nombre no debe incluir el emoji de desgracia social
      const nameText = screen.getByText(/Opponent Player/);
      expect(nameText.textContent).not.toContain("🥲");
    });
  });

  describe("Prioridad de emojis", () => {
    it("muestra emoji de desgracia social sobre emoji de asesino", () => {
      const playerDisgraceAndMurderer = {
        ...basePlayer,
        is_in_social_disgrace: true,
      };

      render(
        <OpponentBox
          player={playerDisgraceAndMurderer}
          index={0}
          isCurrentTurn={false}
          isMurderer={true}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      // Debe mostrar 🥲 en lugar de 🗡️
      const nameElement = screen.getByText(/🥲.*Opponent Player/);
      expect(nameElement).toBeInTheDocument();
      expect(nameElement.textContent).not.toContain("🗡️");
    });

    it("muestra emoji de desgracia social sobre emoji de cómplice", () => {
      const playerDisgraceAndAccomplice = {
        ...basePlayer,
        is_in_social_disgrace: true,
      };

      render(
        <OpponentBox
          player={playerDisgraceAndAccomplice}
          index={0}
          isCurrentTurn={false}
          isMurderer={false}
          isAccomplice={true}
          onClick={() => {}}
        />
      );

      // Debe mostrar 🥲 en lugar de 🤝
      const nameElement = screen.getByText(/🥲.*Opponent Player/);
      expect(nameElement).toBeInTheDocument();
      expect(nameElement.textContent).not.toContain("🤝");
    });

    it("muestra emoji de asesino cuando NO está en desgracia social", () => {
      const murdererPlayer = {
        ...basePlayer,
        is_in_social_disgrace: false,
      };

      render(
        <OpponentBox
          player={murdererPlayer}
          index={0}
          isCurrentTurn={false}
          isMurderer={true}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      // Buscar el div que contiene el nombre
      const nameElement = screen.getByText((content, element) => {
        return element?.className === 'name-tag' && content.includes('🗡️') && content.includes('Opponent Player');
      });
      expect(nameElement).toBeInTheDocument();
    });

    it(
      "muestra emoji de cómplice cuando NO está en desgracia social y NO es asesino",
      () => {
        const accomplicePlayer = {
          ...basePlayer,
          is_in_social_disgrace: false,
        };

        render(
          <OpponentBox
            player={accomplicePlayer}
            index={0}
            isCurrentTurn={false}
            isMurderer={false}
            isAccomplice={true}
            onClick={() => {}}
          />
        );

        // Buscar el div que contiene el nombre
        const nameElement = screen.getByText((content, element) => {
          return element?.className === 'name-tag' && content.includes('🤝') && content.includes('Opponent Player');
        });
        expect(nameElement).toBeInTheDocument();
      }
    );
  });

  describe("Casos edge", () => {
    it("maneja jugador sin nombre", () => {
      const playerNoName = {
        id: 2,
        is_in_social_disgrace: true,
        secrets: [],
      };

      render(
        <OpponentBox
          player={playerNoName}
          index={0}
          isCurrentTurn={false}
          isMurderer={false}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      // Debería mostrar "Jugador" como nombre por defecto con el emoji
      const nameElement = screen.getByText(/🥲.*Jugador/);
      expect(nameElement).toBeInTheDocument();
    });

    it("maneja jugador null/undefined", () => {
      const { container } = render(
        <OpponentBox
          player={null}
          index={0}
          isCurrentTurn={false}
          isMurderer={false}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      // No debería romper, debería mostrar nombre por defecto
      const nameElement = screen.getByText(/Jugador/);
      expect(nameElement).toBeInTheDocument();
      expect(container).not.toBeEmptyDOMElement();
    });

    it("maneja ambas propiedades de desgracia social al mismo tiempo", () => {
      const playerBothProps = {
        ...basePlayer,
        is_in_social_disgrace: true,
        in_social_disgrace: true,
      };

      render(
        <OpponentBox
          player={playerBothProps}
          index={0}
          isCurrentTurn={false}
          isMurderer={false}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      const nameElement = screen.getByText(/🥲.*Opponent Player/);
      expect(nameElement).toBeInTheDocument();
    });
  });

  describe("Integración con otros estados", () => {
    it("muestra correctamente cuando está en turno actual Y en desgracia social", () => {
      const playerInTurnAndDisgrace = {
        ...basePlayer,
        is_in_social_disgrace: true,
      };

      render(
        <OpponentBox
          player={playerInTurnAndDisgrace}
          index={0}
          isCurrentTurn={true}
          isMurderer={false}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      const nameElement = screen.getByText(/🥲.*Opponent Player/);
      expect(nameElement).toBeInTheDocument();
    });

    it("muestra emoji con secretos revelados", () => {
      const playerDisgraceWithRevealedSecrets = {
        ...basePlayer,
        is_in_social_disgrace: true,
        secrets: [{ revealed: true }, { revealed: true }, { revealed: true }],
      };

      render(
        <OpponentBox
          player={playerDisgraceWithRevealedSecrets}
          index={0}
          isCurrentTurn={false}
          isMurderer={false}
          isAccomplice={false}
          onClick={() => {}}
        />
      );

      const nameElement = screen.getByText(/🥲.*Opponent Player/);
      expect(nameElement).toBeInTheDocument();

      // Debería mostrar los 3 secretos revelados
      // (esto depende de la implementación específica de OpponentBox)
    });
  });
});
