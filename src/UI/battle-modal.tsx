import { useAppDispatch, useAppSelector } from '../store';
import { closeBattleModal } from '../store/gameSlice';
import './battle-modal.css';

export function BattleModal() {
  const dispatch = useAppDispatch();
  const battle = useAppSelector((s) => s.game.lastBattle);

  if (!battle) return null;

  const playerWon = battle.winnerFaction === 'player';
  const isCapture = !!battle.capturedSettlementId;

  return (
    <div className="battle-modal__backdrop" onClick={() => dispatch(closeBattleModal())}>
      <div
        className={`battle-modal${playerWon ? ' battle-modal--victory' : ' battle-modal--defeat'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="battle-modal__title">
          {isCapture
            ? playerWon
              ? 'Settlement Captured!'
              : 'Capture Failed'
            : playerWon
              ? 'Victory'
              : 'Defeat'}
          {battle.wasTie ? ' (tied, rolled)' : ''}
        </h2>
        <div className="battle-modal__row">
          <div className="battle-modal__side">
            <div className="battle-modal__label">Attacker</div>
            <div className="battle-modal__name">{battle.attackerName}</div>
            <div className="battle-modal__size">Size {battle.attackerSize}</div>
          </div>
          <div className="battle-modal__versus">vs</div>
          <div className="battle-modal__side">
            <div className="battle-modal__label">Defender</div>
            <div className="battle-modal__name">{battle.defenderName}</div>
            <div className="battle-modal__size">Size {battle.defenderSize}</div>
          </div>
        </div>
        {isCapture && playerWon && (
          <div className="battle-modal__capture-note">
            Garrison destroyed. Workforce retained.
          </div>
        )}
        <button
          type="button"
          className="battle-modal__close"
          onClick={() => dispatch(closeBattleModal())}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
