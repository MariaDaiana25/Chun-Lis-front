import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import GameForm from "./formPartida";
import ListasP from "./listasPartidas";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<GameForm />}/>
        <Route path="listaPartida" element={<ListasP />}/>
      </Routes>
    </Router>
  );
}