import { useEffect } from 'react';
import { useThreadsStore } from './store/useThreads';
import { useSettingsStore } from './store/useSettings';
import Sidebar from './components/Sidebar';
import ChatPane from './components/ChatPane';
import SettingsDialog from './components/SettingsDialog';

function App() {
  const { initializeStorage } = useThreadsStore();
  const { showSettings } = useSettingsStore();

  useEffect(() => {
    initializeStorage();
  }, [initializeStorage]);

  return (
    <div className="flex h-screen bg-primary-black">
      <Sidebar />
      <ChatPane />
      {showSettings && <SettingsDialog />}
    </div>
  );
}

export default App;