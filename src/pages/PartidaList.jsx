import React from 'react';
import CrearPartidaButton from '../components/CrearPartidaButton.jsx';
import ItemList from '../components/ItemList.jsx';
import PageNavigator from './PageNavigator.jsx';
import '../styles/PartidaList.css';
import { useNavigate } from 'react-router-dom';

function PartidaList() {
    const navigate = useNavigate(); 
    const handleCreateGame = () => {
        navigate("/crearpartida");
        console.log('¡Crear partida clickeado!');
    };

  return (
    <div className="list-fondo">
      <div className="list-container">
        <CrearPartidaButton 
          onClick={handleCreateGame}
        />
        <ItemList />
        <PageNavigator />
      </div>
    </div>
  );
}

export default PartidaList;