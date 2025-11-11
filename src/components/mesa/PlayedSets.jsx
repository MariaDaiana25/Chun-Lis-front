import React, { useMemo } from "react";
import PropTypes from "prop-types";
import "../../styles/PlayedSets.css";
import StealSetButton from "./StealSetButton";

function getSetKey(s, fallbackIndex = 0) {
  // Normalizamos un identificador estable para el set
  return String(s?.id ?? s?.set_id ?? s?.setId ?? `set_${fallbackIndex}`);
}

export default function PlayedSets({
  grouped,
  allSets = [],           // <- NUEVO: lista plana con el orden real (playedSets)
  loading,
  error,
  className = "",
  currentPlayerId = null,
  onStealSet = null,
  playerHand = [],
  onAddCard,
}) {
  // Verificar si el jugador tiene "Another Victim" en su mano
  const playerHasAnotherVictim =
    Array.isArray(playerHand) &&
    playerHand.some(
      (card) =>
        card.t === "Another Victim" ||
        card.serverId === "Another Victim" ||
        card.label === "Another Victim"
    );

  // Mapa id -> índiceGlobal según la lista plana `allSets` (playedSets)
  const globalIndexById = useMemo(() => {
    const map = new Map();
    if (Array.isArray(allSets)) {
      allSets.forEach((s, i) => {
        map.set(getSetKey(s, i), i);
      });
    }
    return map;
  }, [allSets]);

  return (
    <div className={`played-sets ${className}`}>
      {loading && <div className="ps-status">Cargando sets jugados…</div>}

      {!loading && error && <div className="ps-error">Error: {error}</div>}

      {!loading && !error && (!grouped || grouped.length === 0) && (
        <div className="ps-empty">No se han jugado sets…</div>
      )}

      {!loading && !error && grouped && grouped.length > 0 && (
        <div className="ps-list">
          {grouped.map(([player, sets]) => (
            <section key={player} className="ps-group">
              <header className="ps-group-head">
                <span className="ps-group-title">{player}</span>
                <span className="ps-count">{sets.length} set(s)</span>
              </header>

              <div className="ps-cards">
                {sets.map((s, setIndexInGroup) => {
                  const isOwnSet = s.player_id === currentPlayerId;
                  const isStealable = !isOwnSet && onStealSet && playerHasAnotherVictim;

                  const isStolen = s.stolen;
                  const isStolenFromMe = s.stolen_from_me;
                  const isStolenNotification = s.is_stolen_notification;

                  // Calculamos el índice global usando el id del set
                  const key = getSetKey(s, setIndexInGroup);
                  const globalIndex = globalIndexById.has(key)
                    ? globalIndexById.get(key)
                    : (Array.isArray(allSets)
                        ? allSets.findIndex((x, i) => getSetKey(x, i) === key)
                        : -1);

                  if (globalIndex === -1) {
                    // Aviso silencioso en consola si no pudimos resolver el índice global
                    // (fallback para no romper la UI; el botón no se mostrará inválido)
                    // Puedes quitar este console.warn si no lo querés.
                    // eslint-disable-next-line no-console
                    console.warn("No se encontró índice global para set", key, s);
                  }

                  // Si es una notificación de robo, mostrar un mensaje especial
                  if (isStolenNotification) {
                    return (
                      <article key={key} className="ps-set ps-stolen-notification">
                        <div className="ps-set-meta">
                          <span className="ps-meta-chip" style={{ background: "#dc3545" }}>
                            Set Robado
                          </span>
                          {s.stolen_at && (
                            <time className="ps-time" dateTime={s.stolen_at}>
                              {new Date(s.stolen_at).toLocaleString()}
                            </time>
                          )}
                        </div>
                        <div className="ps-stolen-message">
                          <strong>Tu set fue robado por {s.stolen_by_name}</strong>
                        </div>
                        <div className="ps-card-row">
                          {(s.cards ?? []).map((c, idx) => {
                            const label =
                              typeof c === "string"
                                ? c
                                : c.t ?? c.name ?? c.label ?? c.codigo ?? `C${idx + 1}`;
                            return (
                              <div key={idx} className="ps-card ps-stolen-card">
                                <span className="ps-card-text">{label}</span>
                              </div>
                            );
                          })}
                        </div>
                      </article>
                    );
                  }

                  return (
                    <article key={key} className="ps-set">
                      <div className="ps-set-meta">
                        {s.createdAt && (
                          <time className="ps-time" dateTime={s.createdAt}>
                            {new Date(s.createdAt).toLocaleString()}
                          </time>
                        )}
                        {isOwnSet && (
                          <span className="ps-meta-chip" style={{ background: "#28a745" }}>
                            Tu set
                          </span>
                        )}
                        {isStolen && s.stolen_from_name && (
                          <span
                            className="ps-meta-chip"
                            style={{ background: "#ffc107", color: "#000" }}
                          >
                            Robado de {s.stolen_from_name}
                          </span>
                        )}
                        {isStolenFromMe && s.stolen_by_name && (
                          <span className="ps-meta-chip" style={{ background: "#dc3545" }}>
                            Robado por {s.stolen_by_name}
                          </span>
                        )}
                      </div>

                      <div className="ps-card-row">
                        {(s.cards ?? []).map((c, idx) => {
                          const label =
                            typeof c === "string"
                              ? c
                              : c.t ?? c.name ?? c.label ?? c.codigo ?? `C${idx + 1}`;
                          return (
                            <div key={idx} className="ps-card">
                              <span className="ps-card-text">{label}</span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Botón de robo para sets de otros jugadores, usando índice GLOBAL */}
                      {isStealable && globalIndex >= 0 && (
                        <StealSetButton
                          targetPlayerId={s.player_id}
                          setIndex={globalIndex}   // <-- índice global correcto
                          onStealSet={onStealSet}
                          playerHasAnotherVictim={playerHasAnotherVictim}
                        />
                      )}

                      <div className="ps-card-row">
                      <button
                        className="ps-add-btn"
                        onClick={() => onAddCard({ 
                          setId: String(s.id ?? s.set_id ?? ""),
                          player_id: s.player_id,  // Pasar el dueño del set para Ariadne Oliver
                          playerId: s.player_id    // Alias por compatibilidad
                        })}
                      >
                        Agregar carta
                      </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

PlayedSets.propTypes = {
  grouped: PropTypes.array,       
  allSets: PropTypes.array,       
  loading: PropTypes.bool,
  error: PropTypes.string,
  className: PropTypes.string,
  currentPlayerId: PropTypes.number,
  onStealSet: PropTypes.func,
  playerHand: PropTypes.array,
  onAddCard: PropTypes.func.isRequired,
};
