import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from "react-router-dom";
import './index.css'

import GameForm from "./pages/FormPartida.jsx"

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<GameForm />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
)
