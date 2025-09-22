import React, { useState } from 'react';
import '../styles/ItemList.css';
import fondo3 from "../assets/papelsangre.jpg"; 

const ItemList = () => {
  const [items, setItems] = useState([
    { id: 1, text: 'List Item', completed: true },
    { id: 2, text: 'List Item', completed: true },
    { id: 3, text: 'List Item', completed: true },
    { id: 4, text: 'List Item', completed: true },
    { id: 5, text: 'List Item', completed: true },
    { id: 6, text: 'List Item', completed: true },
    { id: 7, text: 'List Item', completed: true },
    { id: 8, text: 'List Item', completed: true },
    { id: 9, text: 'List Item', completed: true },
    { id: 10, text: 'List Item', completed: true },
    { id: 11, text: 'List Item', completed: true },
    { id: 12, text: 'List Item', completed: true }
  ]);

  const toggleItem = (id) => {
    setItems(items.map(item =>
      item.id === id ? { ...item, completed: !item.completed } : item
    ));
  };

  return (
    <div className="item-list-container right">
      <ul 
        className="item-list"
        style={{ "--rcover": `url(${fondo3})` }}
      >
        {items.map((item) => (
          <li key={item.id} className="list-item">
            <div className="item-content">
              <div className="item-icon">
                <span>A</span>
              </div>
              <span className="item-text">{item.text}</span>
            </div>
            <label className="checkbox-container">
              <input
                type="checkbox"
                checked={item.completed}
                onChange={() => toggleItem(item.id)}
                className="checkbox-input"
              />
              <span className="checkmark"></span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ItemList;