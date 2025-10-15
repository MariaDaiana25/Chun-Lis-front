import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import "../../styles/PlayedSets.css";
import API_CONFIG from "../../config/api.js";

/**
 * Muestra los sets jugados por jugador.
 * Soporta respuesta del backend como array directo o { played_sets: [...] }.
 */
export default function PlayedSets({ gameId, playerId, autoRefreshMs = 0, className = "" }) {
  const [state, setState] = useState({
    loading: true,
    error: null,
    data: [],
  });

  async function fetchSets() {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}/game/${gameId}/sets`, {
        headers: { "X-Player-Id": playerId ? String(playerId) : "" },
      });

      const text = await res.text();
      const parsed = text ? JSON.parse(text) : [];

      if (!res.ok) {
        throw new Error(parsed?.detail || `${res.status} ${res.statusText}`);
      }

      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.played_sets)
        ? parsed.played_sets
        : [];

      setState({ loading: false, error: null, data: arr });
    } catch (e) {
      setState({
        loading: false,
        error: e?.message || "Error al cargar sets.",
        data: [],
      });
    }
  }

  useEffect(() => {
    if (gameId) fetchSets();
  }, [gameId]);

  useEffect(() => {
    if (!autoRefreshMs || autoRefreshMs <= 0) return;
    const id = setInterval(fetchSets, autoRefreshMs);
    return () => clearInterval(id);
  }, [autoRefreshMs, gameId]);

  // Agrupar por jugador
  const grouped = (() => {
    const rows = (state.data ?? []).map((s, i) => ({
      id: s.id ?? s.set_id ?? `set_${i}`,
      playerName:
        s.player_name ??
        s.playerName ??
        s.player ??
        `Jugador ${s.player_id ?? "?"}`,
      createdAt: s.created_at ?? s.timestamp ?? null,
      cards: Array.isArray(s.cards ?? s.cartas) ? (s.cards ?? s.cartas) : [],
    }));

    const byPlayer = new Map();
    for (const r of rows) {
      const k = r.playerName || "Jugador";
      if (!byPlayer.has(k)) byPlayer.set(k, []);
      byPlayer.get(k).push(r);
    }
    return [...byPlayer.entries()].sort(([a], [b]) =>
      String(a).localeCompare(String(b), "es")
    );
  })();

  return (
    <div className={`played-sets ${className}`}>
      {state.loading && <div className="ps-status">Cargando sets jugados…</div>}

      {!state.loading && state.error && (
        <div className="ps-error">Error: {state.error}</div>
      )}

      {!state.loading && !state.error && grouped.length === 0 && (
        <div className="ps-empty">No se han jugado sets…</div>
      )}

      {!state.loading && !state.error && grouped.length > 0 && (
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
  gameId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  playerId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  autoRefreshMs: PropTypes.number,
  className: PropTypes.string,
};
