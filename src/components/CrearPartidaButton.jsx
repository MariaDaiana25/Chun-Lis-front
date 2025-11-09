import React from 'react';

import '../styles/CrearPartidaButton.css';
import { useNavigate } from 'react-router-dom';


const CrearPartidaButton = ({ onClick, disabled = false }) => {
    const navigate = useNavigate();
    const handleSubmit =  async (e) => {
        navigate("/partida")
    };
  
  return (
    <form onSubmit={handleSubmit}>
        <button 
            className="crear-partida-btn" 
            onClick={onClick}
            disabled={disabled}
            title="Crear nueva partida"
        >
      <span className="btn-icon">+</span>
      <span className="btn-text">Crear Partida</span>
    </button>
    </form>
  );
};


export default CrearPartidaButton;