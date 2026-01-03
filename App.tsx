
import React, { useState, useEffect, useCallback } from 'react';
import { ViewMode, MenuItem, Order, DAYS_OF_WEEK, Worker, AdminUser } from './types';
import { AdminPanel } from './components/AdminPanel';
import { WorkerOrderForm } from './components/WorkerOrderForm';
import { 
  UserCircle, 
  Settings, 
  HardHat,
  RefreshCw,
  CloudCheck,
  CloudOff,
  Loader2
} from 'lucide-react';

const SPREADSHEET_ID = '11t0e0P7BPvhMaImNgmEIr-7odkquei4YU9iZvtpfVFk';

const GET_CSV_URL = (sheetName: string) => 
  `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;

const App: React.FC = () => {
  const [view, setView] = useState<ViewMode>(ViewMode.WORKER);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [authorizedWorkers, setAuthorizedWorkers] = useState<Worker[]>([]);
  const [authorizedAdmins, setAuthorizedAdmins] = useState<AdminUser[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncStatus, setLastSyncStatus] = useState<'success' | 'error' | 'none'>('none');
  
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [syncScriptUrl, setSyncScriptUrl] = useState(() => localStorage.getItem('canteiro_sync_url') || '');

  const parseCSV = (csvText: string) => {
    const lines = csvText.split('\n');
    const data = lines.map(line => 
      line.split(',').map(cell => cell.replace(/^"(.*)"$/, '$1').trim())
    );
    return data;
  };

  const fetchSpreadsheetData = async () => {
    setIsLoadingData(true);
    try {
      const workerRes = await fetch(GET_CSV_URL('Colaboradores'));
      const workerText = await workerRes.text();
      const workerRows = parseCSV(workerText);
      
      const workers: Worker[] = workerRows.slice(1)
        .filter(row => row[0] && row[1])
        .map(row => ({
          registration: row[0],
          name: row[1],
          id: row[0],
          role: row[2] || ''
        }));

      const adminRes = await fetch(GET_CSV_URL('PERMISSÃO'));
      const adminText = await adminRes.text();
      const adminRows = parseCSV(adminText);
      
      const admins: AdminUser[] = adminRows.slice(1)
        .filter(row => row[0] && row[1])
        .map(row => ({
          email: row[0],
          password: row[1],
          name: row[0].split('@')[0]
        }));

      setAuthorizedWorkers(workers);
      setAuthorizedAdmins(admins);
    } catch (error) {
      console.error('Erro na sincronização:', error);
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    fetchSpreadsheetData();
    const savedMenu = localStorage.getItem('canteiro_menu');
    const savedOrders = localStorage.getItem('canteiro_orders');
    if (savedMenu) setMenu(JSON.parse(savedMenu));
    else {
      const initialMenu = DAYS_OF_WEEK.map((day, i) => ({
        id: `day-${i}-${Date.now()}`,
        dayOfWeek: day,
        breakfastOptions: [],
        lunchOptions: [],
        dinnerOptions: []
      }));
      setMenu(initialMenu);
    }
    if (savedOrders) setOrders(JSON.parse(savedOrders));
  }, []);

  useEffect(() => {
    localStorage.setItem('canteiro_menu', JSON.stringify(menu));
  }, [menu]);

  useEffect(() => {
    localStorage.setItem('canteiro_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    if (syncScriptUrl) {
      localStorage.setItem('canteiro_sync_url', syncScriptUrl);
    }
  }, [syncScriptUrl]);

  const submitToSpreadsheet = async (order: Order) => {
    if (!syncScriptUrl) return;
    
    setIsSyncing(true);
    try {
      const response = await fetch(syncScriptUrl, {
        method: 'POST',
        mode: 'no-cors', // Necessário para Google Apps Script se não houver CORS configurado
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order)
      });
      setLastSyncStatus('success');
    } catch (error) {
      console.error('Erro ao enviar para planilha:', error);
      setLastSyncStatus('error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAddOrder = useCallback((order: Omit<Order, 'id' | 'timestamp'>) => {
    const newOrder: Order = {
      ...order,
      id: `ord-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString()
    };
    
    setOrders(prev => [newOrder, ...prev]);
    
    // Tenta enviar para o Google Sheets em background
    submitToSpreadsheet(newOrder);
  }, [syncScriptUrl]);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {isLoadingData && (
        <div className="fixed inset-0 z-[100] bg-white/90 backdrop-blur-md flex flex-col items-center justify-center">
          <div className="relative">
             <div className="w-20 h-20 border-4 border-orange-100 border-t-orange-600 rounded-full animate-spin"></div>
             <HardHat className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-orange-600" size={32} />
          </div>
          <p className="font-display font-black text-gray-900 uppercase tracking-widest mt-6">Sincronizando Base de Dados...</p>
        </div>
      )}

      <header className="bg-orange-600 text-white shadow-lg sticky top-0 z-50 border-b-4 border-orange-700 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white p-2 rounded-lg text-orange-600 shadow-inner">
              <HardHat size={32} />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-display font-black tracking-tighter leading-none uppercase text-nowrap">Consórcio Aero Maragogi</h1>
              <div className="flex items-center gap-2">
                <p className="text-[10px] md:text-xs font-sans font-bold opacity-90 uppercase tracking-[0.2em] mt-1">Gestão de Obras</p>
                <button onClick={fetchSpreadsheetData} className="mt-1 hover:rotate-180 transition-transform duration-500">
                  <RefreshCw size={12} className="opacity-50" />
                </button>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {syncScriptUrl && (
              <div className="hidden lg:flex items-center gap-2 bg-orange-700/50 px-3 py-1.5 rounded-full">
                {isSyncing ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : lastSyncStatus === 'success' ? (
                  <CloudCheck size={14} className="text-green-300" />
                ) : lastSyncStatus === 'error' ? (
                  <CloudOff size={14} className="text-red-300" />
                ) : (
                  <CloudCheck size={14} className="opacity-50" />
                )}
                <span className="text-[9px] font-black uppercase tracking-widest">Planilha Conectada</span>
              </div>
            )}

            <nav className="flex items-center gap-2 md:gap-4">
              <button 
                onClick={() => setView(ViewMode.WORKER)}
                className={`flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg transition-all font-bold uppercase text-[10px] md:text-xs ${view === ViewMode.WORKER ? 'bg-white text-orange-600 shadow-md' : 'hover:bg-orange-500'}`}
              >
                <UserCircle size={18} /> <span className="hidden sm:inline">Pedido</span>
              </button>
              <button 
                onClick={() => setView(ViewMode.ADMIN)}
                className={`flex items-center gap-2 px-3 md:px-4 py-2 rounded-lg transition-all font-bold uppercase text-[10px] md:text-xs ${view === ViewMode.ADMIN ? 'bg-white text-orange-600 shadow-md' : 'hover:bg-orange-500'}`}
              >
                <Settings size={18} /> <span className="hidden sm:inline">ADM</span> {isAdminAuthenticated && "✓"}
              </button>
            </nav>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {view === ViewMode.WORKER ? (
          <WorkerOrderForm 
            menu={menu} 
            orders={orders}
            authorizedWorkers={authorizedWorkers} 
            onOrder={handleAddOrder} 
          />
        ) : (
          <AdminPanel 
            menu={menu} 
            orders={orders} 
            authorizedAdmins={authorizedAdmins}
            isAuthenticated={isAdminAuthenticated}
            onSetAuthenticated={setIsAdminAuthenticated}
            onUpdateMenu={(m) => setMenu(m)} 
            onClearOrders={() => setOrders([])}
            onLogout={() => { setIsAdminAuthenticated(false); setView(ViewMode.WORKER); }}
            onRefresh={fetchSpreadsheetData}
            syncScriptUrl={syncScriptUrl}
            onSetSyncScriptUrl={setSyncScriptUrl}
          />
        )}
      </main>

      <footer className="bg-gray-900 text-gray-500 py-12 text-center no-print border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-left">
            <p className="font-display font-black tracking-tight text-white uppercase opacity-50 text-xl">CONSORCIO AERO MARAGOGI</p>
            <p className="font-sans text-xs">Sincronizado via Google Sheets</p>
          </div>
          <div className="bg-gray-800 px-6 py-3 rounded-2xl border border-gray-700">
             <p className="text-[10px] font-black uppercase text-gray-400 tracking-[0.2em]">Desenvolvido por</p>
             <p className="font-bold text-orange-500">Jean Campos</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
