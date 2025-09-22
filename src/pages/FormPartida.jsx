import { useState } from "react"; // manejos de estado
import "../styles/FormPartida.css";    // archivo donde contiene el diseno
import { useNavigate } from "react-router-dom";
import papelsangre from "../assets/papelsangre.jpg"

export default function GameForm () {
    // para guardar el nombre de la partida
    // setGameName permite actualizar los valores
    const [gameName, setGameName] = useState("");

    // para guardar la cantidad de jugadores
    // setPlayers permiten actualizar los valores
    const [players, setPlayers] = useState("");

    const [error, setError] = useState("");

    const navigate = useNavigate();

    const handleSubmit = (e) => {
        e.preventDefault();
        
        /* if (!gameName || !players) {
            setError("Completa el nombre de la partida y numero de jugadores.");
            return;
        } */

        if (players < 2 || 6 < players) {
            setError("La cantidad de jugadores debe estar entre 2 y 6");
            return;
        }
        
        setError("");
        navigate("/lobby");
        // para darle informacion al back
        console.log("Nombre de la partida:",gameName);
        console.log("Numero de jugadores", players);
    }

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
                    onChange={(e) => setPlayers((e.target.value))}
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
