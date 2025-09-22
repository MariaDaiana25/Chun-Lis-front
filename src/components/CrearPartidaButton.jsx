
import React from 'react';

import '../styles/CrearPartidaButton.css';


const CrearPartidaButton = ({ onClick, disabled = false }) => {
  
  return (
    
    <button 
      
      className="crear-partida-btn" 
      
      onClick={onClick}
      
      disabled={disabled}
      
      title="Crear nueva partida"
    >
      <span className="btn-icon">+</span>
      <span className="btn-text">Crear Partida</span>
    </button>
  );
};


export default CrearPartidaButton;