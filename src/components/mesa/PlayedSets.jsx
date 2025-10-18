import PropTypes from "prop-types";
import "../../styles/PlayedSets.css";
import StealSetButton from "./StealSetButton";

export default function PlayedSets({
  grouped,
  loading,
  error,
  className = "",
  currentPlayerId = null,
  onStealSet = null,
  playerHand = []
  onAddCard,
}) {
  // Verificar si el jugador tiene "Another Victim" en su mano
  const playerHasAnotherVictim = Array.isArray(playerHand) && 
    playerHand.some(card => 
      card.t === "Another Victim" || 
      card.serverId === "Another Victim" ||
      card.label === "Another Victim"
    );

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
                {sets.map((s, setIndex) => {
                  // Verificar si este set pertenece a otro jugador (robable)
                  const isOwnSet = s.player_id === currentPlayerId;
                  const isStealable = !isOwnSet && onStealSet && playerHasAnotherVictim;
                  const isStolen = s.stolen; // Verificar si es un set robado
                  const isStolenFromMe = s.stolen_from_me; // Verificar si es una notificación de robo
                  const isStolenNotification = s.is_stolen_notification; // Verificar si es solo notificación

                  // Si es una notificación de robo, mostrar un mensaje especial
                  if (isStolenNotification) {
                    return (
                      <article key={s.id} className="ps-set ps-stolen-notification">
                        <div className="ps-set-meta">
                          <span className="ps-meta-chip" style={{background: '#dc3545'}}>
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
                    <article key={s.id} className="ps-set">
                      <div className="ps-set-meta">
                        {s.createdAt && (
                          <time className="ps-time" dateTime={s.createdAt}>
                            {new Date(s.createdAt).toLocaleString()}
                          </time>
                        )}
                        {isOwnSet && (
                          <span className="ps-meta-chip" style={{background: '#28a745'}}>
                            Tu set
                          </span>
                        )}
                        {isStolen && s.stolen_from_name && (
                          <span className="ps-meta-chip" style={{background: '#ffc107', color: '#000'}}>
                            Robado de {s.stolen_from_name}
                          </span>
                        )}
                        {isStolenFromMe && s.stolen_by_name && (
                          <span className="ps-meta-chip" style={{background: '#dc3545'}}>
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
                      
                      {/* Botón de robo para sets de otros jugadores */}
                      {isStealable && (
                        <StealSetButton
                          targetPlayerId={s.player_id}
                          setIndex={setIndex}
                          onStealSet={onStealSet}
                          playerHasAnotherVictim={playerHasAnotherVictim}
                        />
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

                      <button
                        className="ps-add-btn"
                        onClick={() => onAddCard(s)}
                      >
                        Agregar carta
                      </button>
                    </div>
                  </article>
                ))}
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
  loading: PropTypes.bool,
  error: PropTypes.string,
  className: PropTypes.string,
  currentPlayerId: PropTypes.number,
  onStealSet: PropTypes.func,
  playerHand: PropTypes.array
  onAddCard: PropTypes.func.isRequired,
};
