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
    const [players, setPlayers] = useState(4); // Valor por defecto: 4 jugadores

    const [error, setError] = useState("");

    const [message, setMessage] = useState("");

    // Estados para contraseña
    const [requirePassword, setRequirePassword] = useState(false);
    const [password, setPassword] = useState("");

    const navigate = useNavigate();

    const handleSubmit =  async (e) => {
        e.preventDefault();
        if (!players || players < 2 || players > 6) {
            setError("Debes seleccionar una cantidad de jugadores válida");
            return;
        }
        if (requirePassword && !password.trim()) {
            setError("Debes ingresar una contraseña");
            return;
        }
        try {
            const player_ID = parseInt(localStorage.getItem("player_id"), 10);
            const gameData = {
                player_id: player_ID,
                max_players: players,
                private: false,
                password: requirePassword ? password : null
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
                    Nombre de la partida
                </label>
                <input
                    type="text"
                    value={gameName}
                    onChange={(e) => setGameName(e.target.value)}
                    placeholder="Escribi tu nombre"
                    className="input-cp"
                />
                
                <label className="label-cp">
                    Cantidad de Jugadores
                </label>
                <select
                    value={players}
                    onChange={(e) => setPlayers(Number(e.target.value))}
                    className="input-cp"
                    style={{ cursor: 'pointer' }}
                >
                    <option value={2}>2 jugadores</option>
                    <option value={3}>3 jugadores</option>
                    <option value={4}>4 jugadores</option>
                    <option value={5}>5 jugadores</option>
                    <option value={6}>6 jugadores</option>
                </select>

                <label className="label-cp password-toggle">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                        <div className="checkbox-wrapper">
                            <input
                                type="checkbox"
                                checked={requirePassword}
                                onChange={(e) => {
                                    setRequirePassword(e.target.checked);
                                    if (!e.target.checked) setPassword("");
                                }}
                                id="password-checkbox"
                            />
                            <label htmlFor="password-checkbox" className="checkbox-label">
                                <span className="checkbox-custom"></span>
                            </label>
                        </div>
                        <span className="labelText" style={{ fontSize: '16px', fontWeight: '500' }}>
                            ¿Contraseña?
                        </span>
                    </div>
                </label>

                {requirePassword && (
                    <>
                        <label className="label-cp">
                            Contraseña
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Ingresa una contraseña"
                            className="input-cp"
                        />
                    </>
                )}

                {error && <p className="error">{error}</p>}
                <button type="submit" className="button-cp">
                    Continuar
                </button>
            </form>
        </div>
    );
}