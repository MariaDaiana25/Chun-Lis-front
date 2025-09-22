import { useState } from "react"; // manejos de estado
import "../styles/Lobby.css";    // archivo donde contiene el diseno
import { useNavigate } from "react-router-dom";

export default function Lobby () {

     const navigate = useNavigate();
    const handleSubmit = (e) => {
        e.preventDefault();
        navigate("/partida");
    }

  return (
    <form onSubmit={handleSubmit} >
        <div className="lobby-container">
            <h1 className="lobby-title">Lobby de la Partida</h1>
            <ul className="players-list">
                <li className="player-item">Jugador 1</li>
                <li className="player-item">Jugador 2</li>
            </ul>
            <button className="start-button" type="submit">
                Iniciar Partida
            </button>
        </div>
    </form>
  );
};
