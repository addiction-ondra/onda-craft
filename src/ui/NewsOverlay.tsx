import type { GameController } from '../controller/GameController';
import type { NewsItem } from '../game/news';
import { WORLD_IDS } from '../game/worlds';
import { CS } from '../i18n/cs';
import { NPC_PIC } from './NpcPics';

/** Ikona světa (stejná jako na mapě světů). */
const WORLD_EMOJI: Record<string, string> = { island: '🏰', ice: '❄️', pirate: '🏝️' };

/**
 * Okno „Nová postava!“ – při prvních 5 spuštěních po přidání postavy.
 * Obrázek postavy, ikona a jméno světa, krátká věta (čte ji hlas) a velké ✔.
 */
export function NewsOverlay({ game, items }: { game: GameController; items: NewsItem[] }) {
  return (
    <div className="overlay dim">
      <div className="card news-card" data-news={items.map((n) => n.id).join(' ')}>
        <div className="news-title">✨ {items.length > 1 ? CS.news.many : CS.news.one} ✨</div>
        <div className="news-items">
          {items.map((n) => (
            <div key={n.id} className="news-item" data-id={n.id}>
              <div className="news-pics">
                {n.npcs.map((k) => {
                  const Pic = NPC_PIC[k];
                  return Pic ? (
                    <span key={k} className="news-pic">
                      <Pic />
                    </span>
                  ) : null;
                })}
              </div>
              <div className="news-world">
                <span className="news-world-emoji" aria-hidden>
                  {WORLD_EMOJI[n.world]}
                </span>
                <span>{CS.worlds.names[WORLD_IDS.indexOf(n.world)]}</span>
              </div>
              <p className="news-text">{CS.news.items[n.id]}</p>
            </div>
          ))}
        </div>
        <button className="go-btn news-ok" aria-label={CS.news.ok} onClick={() => game.closeNews()}>
          ✔
        </button>
      </div>
    </div>
  );
}
