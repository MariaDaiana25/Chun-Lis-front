import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/avatar.css";

// íconos precargados en /public/avatars o /src/assets/avatars
const AVATARS = [
  { id: "a1", url: "/avatars/detective.png", label: "Detective" },
  { id: "a2", url: "/avatars/poirot.png",    label: "Poirot" },
  { id: "a3", url: "/avatars/victim.png",     label: "Víctima" },
  { id: "a4", url: "/avatars/thief.png",      label: "Ladrón" },
  { id: "a5", url: "/avatars/maid.png",       label: "Mucama" },
];

export default function AvatarPicker() {
  const [selected, setSelected] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const prev = localStorage.getItem("avatar_url");
    if (prev) {
      const found = AVATARS.find(a => a.url === prev);
      if (found) setSelected(found.id);
    }
  }, []);

  function handleConfirm() {
    const item = AVATARS.find(a => a.id === selected);
    if (!item) return;
    // guardamos localmente (luego podés sincronizar con backend)
    localStorage.setItem("avatar_url", item.url);
    navigate("/"); // volvemos a la pantalla anterior
  }

  return (
    <div className="avatar-page">
      <div className="avatar-card">
        <h2>Elegí tu avatar</h2>

        <div className="avatar-grid" role="listbox" aria-label="Avatares">
          {AVATARS.map(a => (
            <button
              key={a.id}
              className={`avatar-item ${selected === a.id ? "is-active" : ""}`}
              onClick={() => setSelected(a.id)}
              role="option"
              aria-selected={selected === a.id}
              title={a.label}
            >
              <img src={a.url} alt={a.label} />
            </button>
          ))}
        </div>

        <div className="picker-actions">
          <button className="btn ghost" onClick={() => navigate(-1)}>Cancelar</button>
          <button className="btn primary" disabled={!selected} onClick={handleConfirm}>
            Usar avatar
          </button>
        </div>
      </div>
    </div>
  );
}
