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
        <div className="draft-header">
          <h3>Próximas Cartas</h3>
          <div className="draft-subtitle">(Fijas desde el inicio)</div>
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="draft-slot">
            <div className="draft-loading">
              <div>Cargando...</div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Mostrar error
  if (error) {
    return (
      <div className="draft-container">
        <div className="draft-header">
          <h3>Próximas Cartas</h3>
          <div className="draft-subtitle">(Fijas desde el inicio)</div>
        </div>
        <div className="draft-error">
          {error}
        </div>
      </div>
    );
  }

  // Mostrar cartas del draft
  return (
    <div className="draft-container">
      <div className="draft-header">
        <div className="draft-subtitle"></div>
      </div>
      
      {draftCards.map((card, index) => (
        <div key={card.id || index} className="draft-slot">
          <Card 
            label={card.t || card.label || card.name || `Carta ${index + 1}`} 
            w={84} 
            h={120}
            interactive={false} // No interactuable
          />
        </div>
      ))}
      
      {/* Mostrar slots vacíos si no hay cartas suficientes */}
      {Array.from({ length: Math.max(0, 3 - draftCards.length) }).map((_, index) => (
        <div key={`empty-${index}`} className="draft-slot">
          <div className="draft-empty">
            <div>---</div>
          </div>
        </div>
      ))}
    </div>
  );
}
