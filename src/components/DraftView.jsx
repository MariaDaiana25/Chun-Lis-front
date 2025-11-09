import React from "react";
import Card from "./Card.jsx";

export default function DraftView({
  draftCards = [],
  loading = false,
  error = null,
  myHand = [],
  isMyTurn = false,
  takeDraftCard = null,
  draftSelected = [],
  toggleDraftSelect = null,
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
        <div className="draft-error">{error}</div>
      </div>
    );
  }

  // Mostrar cartas del draft
  return (
    <div
      className="draft-container"
      style={{
        //border: "2px solid rgba(9, 224, 44, 1)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <div style={{ display: "flex", flexDirection: "row" }}>
        <div className="draft-header">
          <div className="draft-subtitle"></div>
        </div>

        {draftCards.map((card, index) => {
          const key = card.id || index;
          const selected =
            Array.isArray(draftSelected) &&
            (draftSelected.includes(index) ||
              draftSelected.includes(String(index)) ||
              draftSelected.includes(key));
          return (
            <div
              key={key}
              className="draft-slot"
              onClick={() => {
                if (typeof toggleDraftSelect === "function")
                  toggleDraftSelect(index);
              }}
              style={{
                cursor:
                  typeof toggleDraftSelect === "function"
                    ? "pointer"
                    : "default",
                border: selected
                  ? "2px solid #ffd700"
                  : "2px solid transparent",
                borderRadius: 6,
                padding: 4,
              }}
            >
              <Card
                label={
                  card.t || card.label || card.name || `Carta ${index + 1}`
                }
                w={84}
                h={120}
                interactive={false}
              />
            </div>
          );
        })}

        {/* Mostrar slots vacíos si no hay cartas suficientes */}
        {Array.from({ length: Math.max(0, 3 - draftCards.length) }).map(
          (_, index) => (
            <div key={`empty-${index}`} className="draft-slot">
              <div className="draft-empty">
                <div>---</div>
              </div>
            </div>
          )
        )}
      </div>

      {/* Global action button for selected draft card */}
      <div style={{ marginTop: 12, textAlign: "center" }}>
        <button
          type="button"
          disabled={
            loading ||
            !isMyTurn ||
            (Array.isArray(myHand) && myHand.length >= 6) ||
            !takeDraftCard ||
            !(Array.isArray(draftSelected) && draftSelected.length > 0)
          }
          onClick={async () => {
            if (!takeDraftCard) return;
            const firstKey =
              Array.isArray(draftSelected) && draftSelected.length > 0
                ? draftSelected[0]
                : null;
            if (firstKey == null) return;
            // Resolve index: if numeric, use it directly; otherwise try to find by id
            let idx = -1;
            if (
              typeof firstKey === "number" ||
              (!Number.isNaN(Number(firstKey)) &&
                String(firstKey).trim() !== "")
            ) {
              idx = Number(firstKey);
            }
            if (!Number.isFinite(idx) || idx < 0 || idx >= draftCards.length) {
              // fallback: try to locate by id
              idx = draftCards.findIndex(
                (c, i) =>
                  (c.id || i) === firstKey || String(i) === String(firstKey)
              );
            }
            try {
              console.debug("DraftView: taking selected index", idx, {
                firstKey,
                draftSelected,
              });
              await takeDraftCard(idx);
            } catch (e) {
              // handled in hook
            }
          }}
          className="draft-take-btn"
        >
          {loading ? "Tomando..." : "Tomar seleccionada"}
        </button>
      </div>
    </div>
  );
}
