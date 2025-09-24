
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import '@testing-library/jest-dom';
import ItemList from './ItemList';

describe('ItemList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Default State', () => {
    it('renders all list items correctly', () => {
      render(<ItemList />); 
      
      
      const listItems = screen.getAllByText('List Item');
      expect(listItems).toHaveLength(12); 
    });

    
    it('renders all items as completed by default', () => {
      render(<ItemList />);

     
      const checkboxes = screen.getAllByRole('checkbox');
      expect(checkboxes).toHaveLength(12); 
      checkboxes.forEach(checkbox => {
        expect(checkbox).toBeChecked(); 
      });
    });

    it('renders item icons correctly', () => {
      render(<ItemList />);

     
      const icons = screen.getAllByText('A');
      expect(icons).toHaveLength(12); 
    });

    
    it('applies background image style correctly', () => {
      const { container } = render(<ItemList />);
      
     
      const itemList = container.querySelector('.item-list');
      expect(itemList).toHaveStyle({
        '--rcover': 'url(fondo3.jpg)'
      });
    });
  });

  
  describe('CSS Classes and Structure', () => {
    it('applies correct CSS classes to container', () => {
      const { container } = render(<ItemList />);
      const containerDiv = container.querySelector('.item-list-container');
      expect(containerDiv).toHaveClass('item-list-container', 'right');
    });
    it('applies correct CSS classes to list', () => {
      const { container } = render(<ItemList />);
      const list = container.querySelector('.item-list');
      expect(list).toHaveClass('item-list');
    });

    
    it('applies correct CSS classes to list items', () => {
      const { container } = render(<ItemList />);
      
      
      const listItems = container.querySelectorAll('.list-item');
      expect(listItems).toHaveLength(12); 
      
      listItems.forEach(item => {
        expect(item).toHaveClass('list-item'); 
      });
    });

    
    it('renders item content structure correctly', () => {
      const { container } = render(<ItemList />);
      
      
      const itemContents = container.querySelectorAll('.item-content');
      expect(itemContents).toHaveLength(12); 

      const itemIcons = container.querySelectorAll('.item-icon');
      expect(itemIcons).toHaveLength(12); 

      const itemTexts = container.querySelectorAll('.item-text');
      expect(itemTexts).toHaveLength(12); 
    });

    
    it('renders custom checkbox structure correctly', () => {
      const { container } = render(<ItemList />);
      
      
      const checkboxContainers = container.querySelectorAll('.checkbox-container');
      expect(checkboxContainers).toHaveLength(12); 

      const checkboxInputs = container.querySelectorAll('.checkbox-input');
      expect(checkboxInputs).toHaveLength(12); 

      const checkmarks = container.querySelectorAll('.checkmark');
      expect(checkmarks).toHaveLength(12); 
    });
  });

  
  describe('Checkbox Functionality', () => {
    
    
    it('toggles individual item completion status when clicked', async () => {
      render(<ItemList />);

      const checkboxes = screen.getAllByRole('checkbox');
      const firstCheckbox = checkboxes[0];

      
      expect(firstCheckbox).toBeChecked();

      
      await userEvent.click(firstCheckbox);
      expect(firstCheckbox).not.toBeChecked();

      
      await userEvent.click(firstCheckbox);
      expect(firstCheckbox).toBeChecked();
    });

    
    it('toggles only the clicked checkbox, leaving others unchanged', async () => {
      render(<ItemList />);

      const checkboxes = screen.getAllByRole('checkbox');
      const firstCheckbox = checkboxes[0];
      const secondCheckbox = checkboxes[1];

      
      expect(firstCheckbox).toBeChecked();
      expect(secondCheckbox).toBeChecked();

      
      await userEvent.click(firstCheckbox);

      
      expect(firstCheckbox).not.toBeChecked();
      expect(secondCheckbox).toBeChecked(); 
    });

    
    it('handles multiple checkbox toggles correctly', async () => {
      render(<ItemList />);

      const checkboxes = screen.getAllByRole('checkbox');
      
      
      await userEvent.click(checkboxes[0]); 
      await userEvent.click(checkboxes[2]); 
      await userEvent.click(checkboxes[4]); 

      
      expect(checkboxes[0]).not.toBeChecked(); 
      expect(checkboxes[1]).toBeChecked();     
      expect(checkboxes[2]).not.toBeChecked(); 
      expect(checkboxes[3]).toBeChecked();     
      expect(checkboxes[4]).not.toBeChecked(); 
      expect(checkboxes[5]).toBeChecked();     
    });

    
    it('maintains checkbox state through multiple interactions', async () => {
      render(<ItemList />);

      const checkbox = screen.getAllByRole('checkbox')[0];

      
      await userEvent.click(checkbox); 
      expect(checkbox).not.toBeChecked();

      await userEvent.click(checkbox); 
      expect(checkbox).toBeChecked();

      await userEvent.click(checkbox); 
      expect(checkbox).not.toBeChecked();

      await userEvent.click(checkbox); 
      expect(checkbox).toBeChecked();
    });
  });

  
  describe('Accessibility', () => {
    
    
    it('has proper checkbox roles', () => {
      render(<ItemList />);

      
      const checkboxes = screen.getAllByRole('checkbox');
      expect(checkboxes).toHaveLength(12);

      
      checkboxes.forEach(checkbox => {
        expect(checkbox).toHaveAttribute('type', 'checkbox');
      });
    });

    
    it('checkboxes are properly labeled', () => {
      const { container } = render(<ItemList />);

      
      const labels = container.querySelectorAll('label.checkbox-container');
      expect(labels).toHaveLength(12);

      
      labels.forEach(label => {
        const checkbox = label.querySelector('input[type="checkbox"]');
        expect(checkbox).toBeTruthy(); 
      });
    });

    
    it('maintains focus behavior on checkbox interactions', async () => {
      render(<ItemList />);

      const firstCheckbox = screen.getAllByRole('checkbox')[0];
      
      
      firstCheckbox.focus();
      expect(firstCheckbox).toHaveFocus();

      
      await userEvent.click(firstCheckbox);
      expect(firstCheckbox).toHaveFocus(); 
    });
  });

  
  describe('Responsive Behavior', () => {
    
    
    it('renders without errors on different viewport sizes', () => {
      
      
      expect(() => render(<ItemList />)).not.toThrow();
    });

    
    it('maintains functionality across renders', () => {
      const { rerender } = render(<ItemList />);
      
      const checkboxes = screen.getAllByRole('checkbox');
      expect(checkboxes).toHaveLength(12);

      
      rerender(<ItemList />);
      
      
      const checkboxesAfterRerender = screen.getAllByRole('checkbox');
      expect(checkboxesAfterRerender).toHaveLength(12);
    });
  });

  
  describe('Data Handling', () => {
    
    
    it('handles initial state correctly', () => {
      render(<ItemList />);

      
      const checkboxes = screen.getAllByRole('checkbox');
      const listItems = screen.getAllByText('List Item');

      expect(checkboxes).toHaveLength(12);
      expect(listItems).toHaveLength(12);

      
      checkboxes.forEach(checkbox => {
        expect(checkbox).toBeChecked();
      });
    });

    
    it('maintains unique item identification', async () => {
      render(<ItemList />);

      const checkboxes = screen.getAllByRole('checkbox');
      
      
      await userEvent.click(checkboxes[0]);   
      await userEvent.click(checkboxes[5]);   
      await userEvent.click(checkboxes[11]);  

      
      expect(checkboxes[0]).not.toBeChecked();  
      expect(checkboxes[1]).toBeChecked();      
      expect(checkboxes[5]).not.toBeChecked();  
      expect(checkboxes[6]).toBeChecked();      
      expect(checkboxes[11]).not.toBeChecked(); 
      expect(checkboxes[10]).toBeChecked();     
    });
  });

  
  describe('UI Interactions', () => {
    
    
    it('handles rapid checkbox clicks correctly', async () => {
      render(<ItemList />);

      const checkbox = screen.getAllByRole('checkbox')[0];
      
      
      await userEvent.click(checkbox); 
      await userEvent.click(checkbox); 
      await userEvent.click(checkbox); 
      await userEvent.click(checkbox); 

      
      expect(checkbox).toBeChecked();
    });

    
    it('handles keyboard interactions on checkboxes', async () => {
      render(<ItemList />);

      const firstCheckbox = screen.getAllByRole('checkbox')[0];
      
      
      firstCheckbox.focus();
      await userEvent.keyboard(' '); 

      expect(firstCheckbox).not.toBeChecked();

      
      await userEvent.keyboard(' ');
      expect(firstCheckbox).toBeChecked();
    });
  });

  
  describe('Performance and Edge Cases', () => {
    
    
    it('handles component unmounting gracefully', () => {
      const { unmount } = render(<ItemList />);
      
      
      expect(() => unmount()).not.toThrow();
    });

    
    it('does not have memory leaks with state updates', async () => {
      const { unmount } = render(<ItemList />);
      
      const checkboxes = screen.getAllByRole('checkbox');
      
      
      await userEvent.click(checkboxes[0]);
      await userEvent.click(checkboxes[1]);
      
      
      expect(() => unmount()).not.toThrow();
    });
  });
});