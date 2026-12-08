import { Hud } from './UI/hud';
import { BattleModal } from './UI/battle-modal';
import { ArmyBar } from './UI/army-bar';
import { CampaignMap } from './map/campaign-map';
import { SettlementPanel } from './menus/settlements/settlement-panel';
import { GeneralPanel } from './menus/military/general-panel';
import { BuildingMenu } from './menus/settlements/per-settlement-menu/building-menu';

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
      <BuildingMenu />
    </div>
  );
}

export default App;
