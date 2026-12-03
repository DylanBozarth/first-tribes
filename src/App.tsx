import { Hud } from './UI/hud';
import { BattleModal } from './UI/battle-modal';
import { ArmyBar } from './UI/army-bar';
import { CampaignMap } from './map/campaign-map';
import { SettlementPanel } from './menus/settlements/settlement-panel';
import { GeneralPanel } from './menus/military/general-panel';

function App() {
  return (
    <div className="app">
      <Hud />
      <main className="app__map">
        <CampaignMap />
      </main>
      <SettlementPanel />
      <GeneralPanel />
      <ArmyBar />
      <BattleModal />
    </div>
  );
}

export default App;
