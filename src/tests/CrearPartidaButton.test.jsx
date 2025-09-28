import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import CrearPartidaButton from "../components/CrearPartidaButton";

describe('CrearPartidaButton', () => {
  const mockOnClick = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Default State', () => {
    it('renders the button correctly', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const button = screen.getByRole('button');
      expect(button).toBeInTheDocument();
      expect(button).toHaveAttribute('title', 'Crear nueva partida');
    });

    it('renders button text correctly', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      expect(screen.getByText('Crear Partida')).toBeInTheDocument();
    });

    it('renders button icon correctly', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      expect(screen.getByText('+')).toBeInTheDocument();
    });

    it('is enabled by default', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const button = screen.getByRole('button');
      expect(button).toBeEnabled();
      expect(button).not.toHaveAttribute('disabled');
    });
  });

  describe('Props Handling', () => {
    it('handles disabled prop correctly when set to true', () => {
      render(<CrearPartidaButton onClick={mockOnClick} disabled={true} />);

      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('disabled');
    });

    it('handles disabled prop correctly when set to false', () => {
      render(<CrearPartidaButton onClick={mockOnClick} disabled={false} />);

      const button = screen.getByRole('button');
      expect(button).toBeEnabled();
      expect(button).not.toHaveAttribute('disabled');
    });

    it('uses default disabled value when prop is not provided', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const button = screen.getByRole('button');
      expect(button).toBeEnabled();
    });
  });

  describe('CSS Classes and Styling', () => {
    it('applies correct CSS class for styling', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('crear-partida-btn');
    });

    it('applies correct CSS classes to icon element', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const iconElement = screen.getByText('+');
      expect(iconElement).toHaveClass('btn-icon');
    });

    it('applies correct CSS classes to text element', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const textElement = screen.getByText('Crear Partida');
      expect(textElement).toHaveClass('btn-text');
    });
  });

  describe('Click Functionality', () => {
    it('calls onClick function when clicked and enabled', async () => {
      render(<CrearPartidaButton onClick={mockOnClick} disabled={false} />);

      const button = screen.getByRole('button');
      await userEvent.click(button);

      expect(mockOnClick).toHaveBeenCalledTimes(1);
    });

    it('does not call onClick function when disabled', async () => {
      render(<CrearPartidaButton onClick={mockOnClick} disabled={true} />);

      const button = screen.getByRole('button');
      await userEvent.click(button);

      expect(mockOnClick).not.toHaveBeenCalled();
    });

    it('calls onClick function multiple times on multiple clicks', async () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const button = screen.getByRole('button');
      
      await userEvent.click(button);
      await userEvent.click(button);
      await userEvent.click(button);

      expect(mockOnClick).toHaveBeenCalledTimes(3);
    });
  });

  describe('Accessibility', () => {
    it('has correct role attribute', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const button = screen.getByRole('button');
      expect(button).toBeInTheDocument();
    });

    it('has descriptive title attribute for screen readers', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('title', 'Crear nueva partida');
    });

    it('is keyboard accessible when enabled', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const button = screen.getByRole('button');
      expect(button).toBeEnabled();
      
      // Button should be focusable
      button.focus();
      expect(button).toHaveFocus();
    });

    it('is not keyboard accessible when disabled', () => {
      render(<CrearPartidaButton onClick={mockOnClick} disabled={true} />);

      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
    });
  });

  describe('Component Structure', () => {
    it('renders icon and text elements in correct order', () => {
      render(<CrearPartidaButton onClick={mockOnClick} />);

      const button = screen.getByRole('button');
      const children = button.children;

      expect(children).toHaveLength(2);
      expect(children[0]).toHaveClass('btn-icon');
      expect(children[0]).toHaveTextContent('+');
      expect(children[1]).toHaveClass('btn-text');
      expect(children[1]).toHaveTextContent('Crear Partida');
    });

    it('maintains proper semantic structure', () => {
      const { container } = render(<CrearPartidaButton onClick={mockOnClick} />);

      // Should have one button element
      const buttons = container.querySelectorAll('button');
      expect(buttons).toHaveLength(1);

      // Button should contain two span elements
      const spans = container.querySelectorAll('span');
      expect(spans).toHaveLength(2);
    });
  });

  describe('Error Handling', () => {
    it('does not crash when onClick is undefined', () => {
      expect(() => {
        render(<CrearPartidaButton />);
      }).not.toThrow();
    });

    it('handles undefined onClick gracefully on click', async () => {
      render(<CrearPartidaButton />);

      const button = screen.getByRole('button');
      
      expect(() => userEvent.click(button)).not.toThrow();
    });

    it('handles invalid disabled prop values gracefully', () => {
      // Test with string instead of boolean
      render(<CrearPartidaButton onClick={mockOnClick} disabled="false" />);

      const button = screen.getByRole('button');
      // Should still be disabled because "false" string is truthy
      expect(button).toBeDisabled();
    });
  });

  describe('Component Isolation', () => {
    it('does not interfere with other button instances', () => {
      const mockOnClick1 = vi.fn();
      const mockOnClick2 = vi.fn();

      const { rerender } = render(
        <div>
          <CrearPartidaButton onClick={mockOnClick1} />
          <CrearPartidaButton onClick={mockOnClick2} disabled={true} />
        </div>
      );

      const buttons = screen.getAllByRole('button');
      expect(buttons).toHaveLength(2);
      
      expect(buttons[0]).toBeEnabled();
      expect(buttons[1]).toBeDisabled();
    });
  });
});
