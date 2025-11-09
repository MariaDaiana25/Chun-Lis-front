import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";

import FormPartida from "./pages/FormPartida.jsx";
import RegistroJugador from "./pages/RegistroJugador.jsx";
import AvatarPicker from "./components/AvatarPicker.jsx";
import Mesa from "./pages/Mesa.jsx";
import Lobby from "./pages/Lobby.jsx"
import ListPartida  from "./pages/ListaDePartidas.jsx";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RegistroJugador />} />
        <Route path="/avatar" element={<AvatarPicker />} />
        <Route path="/listarpartida" element={<ListPartida />} />
        <Route path="/partida" element={<FormPartida />} />
        <Route path="/lobby/:gameId" element={<Lobby />} />
        <Route path="/mesa/:gameId" element={<Mesa/>} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);