import React from "react";
import PageNavigator from "../components/PageNavigator";
import CrearPartidaButton from "../components/CrearPartidaButton";
import ItemList from "../components/ItemList";

const ListaDePartidas = () => {
  return (
    <div className="lista-partidas-container">
      <h1>Partidas disponibles</h1>

      {/* Botón de crear partida */}
      <CrearPartidaButton onClick={() => console.log("Crear partida")} />

      {/* Lista de partidas */}
      <ItemList />

      {/* Paginación */}
      <PageNavigator />
    </div>
  );
};

export default ListaDePartidas;
