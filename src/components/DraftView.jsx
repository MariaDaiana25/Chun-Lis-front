import React from "react";
import Card from "./Card.jsx";

export default function DraftView({ 
  draftCards = [], 
  loading = false, 
  error = null 
}) {
  // Mostrar loading
  if (loading) {
    return (
      <div className="draft-container">
        {[1, 2, 3].map((i) => (
          <div key={i} className="draft-slot">
            <div className="draft-loading">Loading...</div>
          </div>
        ))}
      </div>
    );
  }

  // Mostrar error
  if (error) {
    return (
      <div className="draft-container">
        <div className="draft-error">
          No se pudieron cargar las cartas.
        </div>
      </div>
    );
  }

  // Mostrar cartas del draft
  return (
    <div className="draft-container">
      {draftCards.map((card, index) => (
        <div key={index} className="draft-slot">
          <Card 
            label={card.t || card.label || ""} 
            w={84} 
            h={120}
            // Sin onClick para evitar interacción
          />
        </div>
      ))}
      
      {/* Rellenar slots vacíos si hay menos de 3 cartas */}
      {Array.from({ length: Math.max(0, 3 - draftCards.length) }).map((_, index) => (
        <div key={`empty-${index}`} className="draft-slot">
          <Card label="" w={84} h={120} />
        </div>
      ))}
    </div>
  );
}
