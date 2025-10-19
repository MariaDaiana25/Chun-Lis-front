import PropTypes from "prop-types";
import "../../styles/PlayedSets.css";

export default function PlayedSets({
  grouped,
  loading,
  error,
  className = "",
  onAddCard,
}) {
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
                <span className="ps-group-title">👤 {player}</span>
                <span className="ps-count">{sets.length} set(s)</span>
              </header>

              <div className="ps-cards">
                {sets.map((s) => (
                  <article key={s.id} className="ps-set">
                    <div className="ps-set-meta">
                      {s.createdAt && (
                        <time className="ps-time" dateTime={s.createdAt}>
                          {new Date(s.createdAt).toLocaleString()}
                        </time>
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
  onAddCard: PropTypes.func.isRequired,
};
