import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";

import RegistroJugador from "./pages/RegistroJugador.jsx";
import AvatarPicker from "./components/AvatarPicker.jsx";
//import AvatarPicker from "./AvatarPicker.jsx";
//import GameForm from "./GameForm.jsx";
//import PartidasListPage from "./PartidasListPage.jsx"; // <-- NUEVO

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RegistroJugador />} />
        <Route path="/avatar" element={<AvatarPicker />} />
        {/*<Route path="/partidas/crearpartida" element={<GameForm />} />
        <Route path="/listasPartidas" element={<PartidasListPage />} />
        {/* si querés, una ruta alias */}
        {/*<Route path="/partidas" element={<PartidasListPage />} />*/}
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
