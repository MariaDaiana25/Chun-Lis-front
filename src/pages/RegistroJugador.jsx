import { useState } from "react";
import { useNavigate } from "react-router-dom";
import portada from "../assets/portada.jpg";
import papelsangre from "../assets/papelsangre.jpg";
import "../styles/RegistroJugador.css";

export default function RegistroJugador() {
  const navigate = useNavigate();
  const [nombre, setNombre] = useState("");
  const [fecha, setFecha] = useState("");
  const [error, setError] = useState("");
  const avatarURL = localStorage.getItem("avatar_url");

  function handleSubmit(e) {
    e.preventDefault();
    if (!nombre.trim() || !fecha) {
      setError("Completá tu nombre y fecha de nacimiento.");
      return;
    }
    const birthDate = new Date(fecha);
    const today = new Date();


    if (birthDate > today) {
      setError("La fecha de nacimiento no puede ser en el futuro.");
      return;
    }


    const oldestValid = new Date();
    oldestValid.setFullYear(today.getFullYear() - 100);
    if (birthDate < oldestValid) {
      setError("La fecha de nacimiento no puede ser tan antigua.");
      return;
    }
    setError("");
    navigate("/listasPartidas");
    console.log("Nombre de la partida:",nombre);
    console.log("Numero de jugadores", fecha);
  }

  return (
    <div className="page">
      {/* Izquierda (portada) */}
      <div className="left" style={{ "--lcover": `url(${portada})` }}>
        <div className="leftOverlay" />
        <div className="leftContent">
          <h1 className="title">Death<br/>On the cards</h1>
        </div>
      </div>

      {/* Derecha (formulario) */}
      <div className="right"style={{ "--rcover": `url(${papelsangre})` }}>
        <div className="card">
          <div className="avatarWrap" aria-hidden>
            <div style={{ position: "relative", display: "inline-block" }}>
              <div className="avatar">
                {avatarURL ? (
                  <img
                    src={avatarURL}
                    alt="Avatar"
                    style={{ width: 40, height: 40, borderRadius: "50%" }}
                  />
                ) : (
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <circle cx="12" cy="7" r="4" stroke="currentColor" strokeWidth="1.5" />
                    <path
                      d="M4 20c0-3.314 3.582-6 8-6s8 2.686 8 6"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  </svg>
                )}
              </div>
                <button className="avatarBtn" onClick={() => navigate("/avatar")}>🗡️</button>
            </div>
          </div>

          <form onSubmit={handleSubmit} >
            <label className="label">
              <span className="labelText">Nombre</span>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Escribí tu nombre"
                className="input"
              />
            </label>

            <label className="label">
              <span className="labelText">Fecha de nacimiento</span>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="input"
              />
            </label>

            {error && <p className="error">{error}</p>}

            <button className="button" type="submit">Siguiente</button>
          </form>
        </div>
      </div>
    </div>
  );
}