import React from "react";
import PageNavigator from "../components/PageNavigator";
import CrearPartidaButton from "../components/CrearPartidaButton";
import ItemList from "../components/ItemList";
import "../styles/lista-partidas.css";

const ListaDePartidas = () => {
  return (
    <div className="lp-page">
      <div className="lp-container">
        <section className="lp-board">
          <div className="lp-board-header">
            <h1 className="lp-title">Partidas disponibles</h1>
            <CrearPartidaButton />
          </div>

          <ItemList />
          <PageNavigator />
        </section>
      </div>
    </div>
  );
};

export default ListaDePartidas;
