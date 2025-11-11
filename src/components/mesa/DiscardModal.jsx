import React, { useEffect, useState } from "react";
import Card from "../Card.jsx";

export default function DiscardModal({
  gameId,
  playerId,
  n = 5,
  onClose,
  onPick, // callback(cardId) => void, si se elige una carta
  pickMode = false, // si true, permite elegir carta
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cards, setCards] = useState([]);
  const [selectedCardIndex, setSelectedCardIndex] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const baseUrl =
      import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
    // Usar el endpoint play-event para obtener las cartas del descarte
    fetch(`${baseUrl}/game/${gameId}/events/play-event`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Player-Id": String(playerId),
      },
      body: JSON.stringify({
        game_id: String(gameId),
        player_id: Number(playerId),
        event_card_name: "Look into the ashes",
        extra_data: {},
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        // Leer las cartas desde effect_applied.available_cards según contrato backend
        const cardsArr =
          data?.effect_applied?.available_cards ||
          data?.cards ||
          data?.discard_cards ||
          data?.last_discarded_cards_id ||
          [];
        if (data?.detail) {
          setError("No se puede cargar el descarte.");
          setCards([]);
        } else if (Array.isArray(cardsArr)) {
          setCards(cardsArr.map((id) => ({ id })));
        } else {
          setCards([]);
        }
      })
      .catch(() => {
        if (active) {
          setError("No se puede cargar el descarte.");
          setCards([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [gameId, playerId, n]);

  return (
    <div
      style={{
        cursor: "pointer",
        position: "fixed",
        width: "400px",
        height: "300px",
        background: "rgba(0,0,0,0.4)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 16,
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        margin: "auto",
      }}
      onClick={pickMode ? undefined : onClose}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: 16,
          boxShadow: "0 2px 12px #0002",
          padding: 24,
          minWidth: 320,
          maxWidth: 400,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontWeight: 700, fontSize: 18 }}>
            Cartas descartadas (seleccione una carta)
          </span>
          <button
            onClick={onClose}
            style={{
              fontSize: 22,
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>
        <div style={{ marginTop: 16 }}>
          {loading ? (
            <div style={{ opacity: 0.7 }}>Cargando...</div>
          ) : error ? (
            <div style={{ color: "#c00", fontWeight: 600 }}>{error}</div>
          ) : cards.length === 0 ? (
            <div style={{ opacity: 0.7 }}>No hay cartas descartadas aún.</div>
          ) : (
            <>
              {pickMode && (
                <div
                  style={{
                    marginBottom: 8,
                    fontWeight: 500,
                    color: "#1976d2",
                    textAlign: "center",
                  }}
                ></div>
              )}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "8px",
                  justifyContent: "center",
                }}
              >
                {cards.map((c, i) => {
                  // Si el id tiene formato serverId::index, extraer solo el serverId
                  const serverId =
                    typeof c.id === "string" && c.id.includes("::")
                      ? c.id.split("::")[0]
                      : c.id;
                  return (
                    <Card
                      key={c.id + "-" + i}
                      label={c.id}
                      w={70}
                      h={100}
                      onClick={
                        pickMode
                          ? (e) => {
                              e.stopPropagation();
                              setSelectedCardIndex(i);
                            }
                          : undefined
                      }
                      active={pickMode && selectedCardIndex === i}
                    />
                  );
                })}
              </div>
            </>
          )}
        </div>
        {pickMode && (
          <div
            style={{
              marginTop: 16,
              textAlign: "right",
              display: "flex",
              gap: 8,
              justifyContent: "flex-end",
            }}
          >
            <button
              onClick={onClose}
              style={{
                background: "#888",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                padding: "8px 16px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
            <button
              onClick={() =>
                selectedCardIndex !== null &&
                onPick(
                  // Enviar el id real de la carta seleccionada
                  (() => {
                    const c = cards[selectedCardIndex];
                    if (!c) return null;
                    if (typeof c.id === "string" && c.id.includes("::")) {
                      return c.id.split("::")[0];
                    }
                    return c.id;
                  })()
                )
              }
              disabled={selectedCardIndex === null}
              style={{
                background: selectedCardIndex !== null ? "#ffd600" : "#ccc",
                color: selectedCardIndex !== null ? "#333" : "#888",
                border: "none",
                borderRadius: 8,
                padding: "8px 16px",
                fontWeight: 700,
                cursor: selectedCardIndex !== null ? "pointer" : "not-allowed",
                boxShadow:
                  selectedCardIndex !== null
                    ? "0 0 8px 2px #ffd600"
                    : undefined,
                transition: "background 0.2s",
              }}
            >
              Confirmar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
