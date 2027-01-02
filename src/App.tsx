import { useEffect } from 'react';
import { act, useApp } from './store';
import { Home } from './ui/Home';
import { PlayerSelect } from './ui/PlayerSelect';
import { Setup } from './ui/Setup';
import { GameInfo } from './ui/GameInfo';
import { History } from './ui/History';
import { People } from './ui/People';
import { PlayerEdit } from './ui/PlayerEdit';
import { Profile } from './ui/Profile';
import { TallyScreen } from './ui/Tally';
import { Series } from './ui/Series';
import { GameScreen } from './ui/Game';
import { Toast } from './ui/Toast';
import { registerFormer, registerLooks, registerTeams } from './ui/lookup';
import { Backdrop } from './ui/Backdrop';
import { Events } from './ui/Events';
import { FrontView } from './ui/FrontPage';
import { setupBackNav } from './lib/backnav';
import { onOpenFile } from './lib/native';
import { useInviteLinks } from './sync/useCommunity';
import { useProfilePhoto, useStatsUpload } from './sync/useStatsUpload';
import { ConflictSheet, LiveBar, LiveSync } from './sync/useLive';
import { JoinHost } from './sync/JoinUi';
import { Incoming } from './ui/Incoming';

export default function App() {
  const s = useApp();
  useEffect(() => {
    act().init();
    // Daten dauerhaft behalten (Safari löscht sonst nach längerer Nichtnutzung)
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);
  useEffect(() => setupBackNav(), []);
  // iPhone-App: eine geöffnete .oinano-Datei (WhatsApp, AirDrop, Mail) landet in der Vorschau
  useEffect(() => (s.ready ? onOpenFile(text => act().importData(text)) : undefined), [s.ready]);
  useInviteLinks(text => act().notify(text));
  useStatsUpload();
  useProfilePhoto();
  registerLooks(s.templates); registerFormer(s.formerPlayers); registerTeams(s.events.flatMap(e => e.bracket?.teams ?? []));
  if (!s.ready) return <div className="screen" />;
  // Formen im Hintergrund passend zum Spiel (Kopien eigener Spiele nutzen das Original)
  const own = s.editKey ? s.templates.find(t => t.key === s.editKey) : undefined;
  const motif = s.screen === 'game' && s.game ? (s.game.game.rules.params?.base ?? s.game.game.rules.key)
    : (s.screen === 'gamepage' || s.screen === 'players') && s.template ? (s.template.params?.base ?? s.template.key)
      : s.screen === 'setup' && own ? (own.params?.base ?? null) : null;
  return (
    <>
      <Backdrop motif={motif} dim={s.screen === 'game'} />
      {s.screen === 'home' && <Home />}
      {s.screen === 'history' && <History />}
      {s.screen === 'events' && <Events />}
      {s.screen === 'people' && <People />}
      {s.screen === 'game' && <><LiveBar /><JoinHost /></>}
      <ConflictSheet />
      <LiveSync />
      {s.screen === 'profile' && <Profile />}
      {s.screen === 'playerEdit' && <PlayerEdit />}
      {s.screen === 'series' && <Series />}
      {s.screen === 'tally' && <TallyScreen />}
      {s.front && <FrontView />}
      {s.screen === 'setup' && <Setup />}
      {s.screen === 'gamepage' && <GameInfo />}
      {s.screen === 'players' && <PlayerSelect />}
      {s.screen === 'game' && s.game && <GameScreen />}
      {s.incoming && <Incoming key={s.incoming.packet.sentAt + s.incoming.plan.title} />}
      <Toast />
    </>
  );
}
