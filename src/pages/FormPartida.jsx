import { useState } from "react"; // manejos de estado
import "../styles/FormPartida.css";    // archivo donde contiene el diseno
import { useNavigate } from "react-router-dom";

import { gameService } from "../services/apiService.js"

export default function GameForm () {
    // para guardar el nombre de la partida
    // setGameName permite actualizar los valores
    const [gameName, setGameName] = useState("");

    // para guardar la cantidad de jugadores
    // setPlayers permiten actualizar los valores
    const [players, setPlayers] = useState("");

    const [error, setError] = useState("");

    const [message, setMessage] = useState("");

    const navigate = useNavigate();

    const handleSubmit =  async (e) => {
        e.preventDefault();
        if (players < 2 || 6 < players) {
            setError("La cantidad de jugadores debe estar entre 2 y 6");
            return;
        }
        try {
            const player_ID = parseInt(localStorage.getItem("player_id"), 10);
            const gameData = {
                player_id: player_ID,
                max_players: players,
                private: false
            };
            const data = await gameService.create(gameData);
            localStorage.setItem("partida_id", data.id);
            localStorage.setItem("maxPlayer", gameData.max_players);
            localStorage.setItem("is_host", "true"); // AGREGADO: Marcar como host
            console.log("partida registrada", data);
            navigate(`/lobby/${data.id}`);
        } catch (err) {
            setError(err.message);
            console.error(err);
        }
    };

    return (
        <div className="container-cp">
            <form onSubmit={handleSubmit} className="form-cp">
                
                <h2 className="title-cp">
                    Crear Partida
                </h2>
                
                <label className="label-cp">
                    <span className="labelText">Nombre de la partida</span>
                </label>
                <input
                    type="text"
                    value={gameName}
                    onChange={(e) => setGameName(e.target.value)}
                    placeholder="Escribi tu nombre"
                    className="input-cp"
                />
                
                <label className="label-cp">
                    <span className = "labelText">Cantidad de Jugadores</span>
                </label>
                <input
                    type="number"
                    value={players}
                    onChange={(e) => setPlayers(Number(e.target.value))}
                    className="input-cp"
                />

                {error && <p className="error">{error}</p>}
                <button type="submit" className="button-cp">
                    Continuar
                </button>
            </form>
        </div>
    );
}