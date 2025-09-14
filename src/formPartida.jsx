import { useState } from "react"; // manejos de estado
import "./GameForm.css";    // archivo donde contiene el diseno
import { useNavigate } from "react-router-dom";

export default function GameForm () {
    // para guardar el nombre de la partida
    // setGameName permite actualizar los valores
    const [gameName, setGameName] = useState("");

    // para guardar la cantidad de jugadores
    // setPlayers permiten actualizar los valores
    const [players, setPlayers] = useState(2);

    const navigate = useNavigate();

    const handleSubmit = (e) => {
        e.preventDefault();
        navigate("/listasPartidas");

        // para darle informacion al back
        console.log("Nombre de la partida:",gameName);
        console.log("Numero de jugadores", players);
    };

    return (
        <div className="container">
            <form onSubmit={handleSubmit} className="form">
                
                <h2 className="title">
                    Crear Partida
                </h2>
                
                <label className="label">
                    Nombre de la partida:
                </label>
                <input
                    type="text"
                    value={gameName}
                    onChange={(e) => setGameName(e.target.value)}
                    required
                    className="input"
                />
                
                <label className="label">
                    Cantidad de Jugadores:
                </label>
                <input
                    type="number"
                    value={players}
                    onChange={(e) => setPlayers(e.target.value)}
                    min="2"
                    max="6"
                    required
                    className="input"
                />

                <button type="submit" className="button">
                    Continuar
                </button>
            </form>
        </div>
    );
}
