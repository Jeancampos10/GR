
import React, { useState, useMemo, useEffect } from 'react';
import { MenuItem, Order, DAYS_OF_WEEK, AdminUser, MealType } from '../types';
import { generateWeeklyMenu } from '../services/geminiService';
import { 
  BarChart3, 
  CalendarDays, 
  FileText, 
  Sparkles,
  Loader2,
  Search,
  MessageSquare,
  X,
  LogOut,
  Lock,
  Save,
  Plus,
  Sun,
  Moon,
  Coffee,
  Edit2,
  Eraser,
  FileSpreadsheet,
  Trash2,
  Filter,
  ArrowRight,
  Calendar,
  Link,
  Code,
  Fingerprint,
  ScanFace
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface AdminPanelProps {
  menu: MenuItem[];
  orders: Order[];
  authorizedAdmins: AdminUser[];
  isAuthenticated: boolean;
  onSetAuthenticated: (val: boolean) => void;
  onUpdateMenu: (menu: MenuItem[]) => void;
  onClearOrders: () => void;
  onLogout: () => void;
  onRefresh: () => void;
  syncScriptUrl: string;
  onSetSyncScriptUrl: (url: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ 
  menu, orders, authorizedAdmins, isAuthenticated, onSetAuthenticated, onUpdateMenu, onLogout, onRefresh,
  syncScriptUrl, onSetSyncScriptUrl
}) => {
  const [activeTab, setActiveTab] = useState<'menu' | 'reports' | 'history'>('reports');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [mealFilter, setMealFilter] = useState<MealType | 'Todos'>('Todos');
  const [restaurantPhone, setRestaurantPhone] = useState(() => localStorage.getItem('canteiro_whatsapp') || '82999666836');
  const [showSyncConfig, setShowSyncConfig] = useState(false);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [editingDayId, setEditingDayId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<MenuItem | null>(null);

  useEffect(() => {
    localStorage.setItem('canteiro_whatsapp', restaurantPhone);
  }, [restaurantPhone]);

  const savedAdminEmail = localStorage.getItem('biometric_admin_email');

  const getWeekDate = (dayName: string) => {
    const dayIndex = DAYS_OF_WEEK.indexOf(dayName);
    if (dayIndex === -1) return '';
    const now = new Date();
    const currentDay = now.getDay();
    const adjustedCurrentDay = currentDay === 0 ? 6 : currentDay - 1;
    const date = new Date(now);
    date.setDate(now.getDate() - adjustedCurrentDay + dayIndex);
    return date.toLocaleDateString('pt-BR');
  };

  const handleBiometricAdmin = async () => {
    setIsAuthenticating(true);
    setLoginError(null);
    try {
      await new Promise(resolve => setTimeout(resolve, 1500));
      if (savedAdminEmail) {
        const admin = authorizedAdmins.find(a => a.email === savedAdminEmail);
        if (admin) {
          onSetAuthenticated(true);
        } else {
          setLoginError('Vínculo administrativo não encontrado na planilha.');
        }
      } else {
        setLoginError('Acesse com email e senha primeiro para vincular a biometria.');
      }
    } catch (e) {
      setLoginError('Falha no acesso biométrico.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const stats = useMemo(() => {
    const today = new Date().toLocaleDateString('pt-BR');
    const todayOrders = orders.filter(o => new Date(o.timestamp).toLocaleDateString('pt-BR') === today);
    const mealCounts = {
      'Café da Manhã': todayOrders.filter(o => o.mealType === 'Café da Manhã').length,
      'Almoço': todayOrders.filter(o => o.mealType === 'Almoço').length,
      'Janta': todayOrders.filter(o => o.mealType === 'Janta').length,
    };
    const chartData = Object.entries(mealCounts).map(([name, total]) => ({ name, total }));
    return { todayOrders, todayOrdersCount: todayOrders.length, mealCounts, chartData };
  }, [orders]);

  const consolidatedHistory = useMemo(() => {
    const grouped: Record<string, any> = {};
    orders.forEach(o => {
      const dateKey = new Date(o.timestamp).toLocaleDateString('pt-BR');
      const key = `${dateKey}_${o.workerRegistration}`;
      if (!grouped[key]) {
        grouped[key] = {
          date: dateKey,
          registration: o.workerRegistration,
          name: o.workerName,
          role: o.workerRole || '',
          breakfast: '',
          lunch: '',
          dinner: '',
          timestamp: o.timestamp 
        };
      }
      if (o.mealType === 'Café da Manhã') grouped[key].breakfast = o.mealOptionSelected;
      if (o.mealType === 'Almoço') grouped[key].lunch = o.mealOptionSelected;
      if (o.mealType === 'Janta') grouped[key].dinner = o.mealOptionSelected;
    });
    return Object.values(grouped).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [orders]);

  const filteredHistory = useMemo(() => {
    return consolidatedHistory.filter(o => {
      const matchesSearch = o.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            o.registration.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            o.role.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesMeal = mealFilter === 'Todos' || 
                          (mealFilter === 'Café da Manhã' && o.breakfast) ||
                          (mealFilter === 'Almoço' && o.lunch) ||
                          (mealFilter === 'Janta' && o.dinner);
      return matchesSearch && matchesMeal;
    });
  }, [consolidatedHistory, searchTerm, mealFilter]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const admin = authorizedAdmins.find(a => a.email.trim().toLowerCase() === email.trim().toLowerCase());
    if (admin && admin.password === password) {
      localStorage.setItem('biometric_admin_email', admin.email);
      onSetAuthenticated(true);
      setLoginError(null);
    } else {
      setLoginError('Credenciais inválidas.');
    }
  };

  const exportToCsv = () => {
    if (filteredHistory.length === 0) return alert("Sem dados para exportar.");
    const headers = ["Data", "Matricula", "Colaborador", "Funcao", "Cafe da Manha", "Almoco", "Janta"];
    const rows = filteredHistory.map(o => [
      o.date,
      o.registration,
      `"${o.name.toUpperCase()}"`,
      `"${o.role.toUpperCase()}"`,
      `"${o.breakfast || ""}"`,
      `"${o.lunch || ""}"`,
      `"${o.dinner || ""}"`
    ]);
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `pedidos_maragogi_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const handleSendWhatsApp = () => {
    if (!restaurantPhone) return alert('Configure o WhatsApp do restaurante primeiro.');
    const today = new Date().toLocaleDateString('pt-BR');
    let msg = `*🏗️ CONSÓRCIO AERO MARAGOGI*\n`;
    msg += `*📊 RESUMO DIÁRIO DE REFEIÇÕES*\n`;
    msg += `📅 Data: *${today}*\n\n`;
    msg += `------------------------------\n`;
    const mealIcons = { 'Café da Manhã': '☕', 'Almoço': '☀️', 'Janta': '🌙' };
    let totalGeral = 0;
    ['Café da Manhã', 'Almoço', 'Janta'].forEach(cat => {
      const catOrders = stats.todayOrders.filter(o => o.mealType === cat as any);
      if (catOrders.length > 0) {
        totalGeral += catOrders.length;
        msg += `${mealIcons[cat as keyof typeof mealIcons]} *${cat.toUpperCase()}* (Total: *${catOrders.length}*)\n`;
        const opts: Record<string, number> = {};
        catOrders.forEach(o => opts[o.mealOptionSelected] = (opts[o.mealOptionSelected] || 0) + 1);
        Object.entries(opts).forEach(([opt, count]) => {
          msg += `  🔸 ${opt}: *${count}*\n`;
        });
        msg += `------------------------------\n`;
      }
    });
    msg += `*🏆 TOTAL GERAL DO DIA: ${totalGeral}*\n`;
    msg += `------------------------------\n`;
    msg += `_Gerado por: Jean Campos_`;
    window.open(`https://wa.me/55${restaurantPhone.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleStatCardClick = (meal: MealType) => {
    setMealFilter(meal);
    setActiveTab('history');
  };

  const startEditing = (item: MenuItem) => {
    setEditingDayId(item.id);
    setEditFormData({ ...item });
  };

  const saveMenuChanges = () => {
    if (!editFormData) return;
    const newMenu = menu.map(m => m.id === editFormData.id ? editFormData : m);
    onUpdateMenu(newMenu);
    setEditingDayId(null);
    setEditFormData(null);
  };

  const handleAIAutoGenerate = async () => {
    setIsGenerating(true);
    const result = await generateWeeklyMenu();
    if (result) {
      onUpdateMenu(result.map((m: any, i: number) => ({
        ...m,
        id: `day-${i}-${Date.now()}`
      })));
    }
    setIsGenerating(false);
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto py-20 animate-in fade-in duration-500">
        <div className="bg-white p-10 rounded-3xl shadow-2xl border-2 border-orange-100">
          <div className="text-center mb-8">
            <div className="bg-orange-600 text-white p-4 rounded-2xl inline-block mb-4 shadow-lg"><Lock size={40} /></div>
            <h2 className="text-2xl font-black font-display uppercase tracking-tight">Painel Administrativo</h2>
            <p className="text-[10px] text-gray-400 font-black uppercase mt-2 tracking-widest">Acesso Restrito</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl outline-none focus:ring-4 focus:ring-orange-100 font-bold" />
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Senha" className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl outline-none focus:ring-4 focus:ring-orange-100 font-bold" />
            {loginError && <p className="text-red-600 text-[10px] font-black uppercase text-center">{loginError}</p>}
            <button type="submit" className="w-full bg-gray-900 text-white py-5 rounded-2xl font-black uppercase text-sm tracking-widest hover:bg-black transition-all">Entrar no Painel</button>
            <button type="button" onClick={onRefresh} className="w-full text-[10px] font-black text-gray-400 uppercase py-2">Sincronizar Planilha</button>
          </form>
          
          <div className="relative py-6">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-100"></div></div>
            <div className="relative flex justify-center text-[10px] uppercase font-black text-gray-400"><span className="bg-white px-4">OU</span></div>
          </div>

          <button 
            onClick={handleBiometricAdmin}
            disabled={isAuthenticating}
            className="w-full bg-orange-50 text-orange-600 p-5 rounded-2xl font-black flex items-center justify-center gap-3 hover:bg-orange-100 transition-all border-2 border-orange-100 disabled:opacity-50"
          >
            {isAuthenticating ? (
              <Loader2 className="animate-spin" size={20}/>
            ) : (
              <>
                <ScanFace size={24} />
                <span className="uppercase text-xs tracking-widest">Biometria ADM</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20 font-sans">
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2 no-print">
        <TabButton active={activeTab === 'reports'} onClick={() => setActiveTab('reports')} icon={<BarChart3 size={20} />} label="Relatórios" />
        <TabButton active={activeTab === 'menu'} onClick={() => setActiveTab('menu')} icon={<CalendarDays size={20} />} label="Cardápio" />
        <TabButton active={activeTab === 'history'} onClick={() => setActiveTab('history')} icon={<FileText size={20} />} label="Tabela de Pedidos" />
        <div className="ml-auto flex items-center gap-2">
           <button onClick={onLogout} className="flex items-center gap-2 px-6 py-4 text-red-600 font-black text-xs uppercase hover:bg-red-50 rounded-xl transition-all"><LogOut size={18} /> Sair</button>
        </div>
      </div>

      {activeTab === 'reports' && (
        <div className="space-y-8 animate-in slide-in-from-bottom-2 no-print">
          <div className="bg-white p-8 rounded-3xl shadow-xl border-2 border-orange-100 space-y-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex-1 w-full">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">WhatsApp do Restaurante</label>
                <div className="flex gap-2">
                  <input type="text" value={restaurantPhone} onChange={e => setRestaurantPhone(e.target.value)} className="w-full max-w-sm px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl font-bold focus:ring-4 focus:ring-orange-100 outline-none" placeholder="82999666836" />
                  <button onClick={handleSendWhatsApp} className="bg-green-600 text-white px-6 py-3 rounded-xl font-black text-xs uppercase flex items-center gap-2 shadow-lg hover:bg-green-700 transition-all active:scale-95"><MessageSquare size={18} /> Resumo WhatsApp</button>
                </div>
              </div>
              <div className="flex gap-2 w-full md:w-auto">
                <button onClick={() => setShowSyncConfig(!showSyncConfig)} className="flex-1 md:flex-none bg-gray-100 text-gray-600 px-6 py-4 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-2 hover:bg-gray-200 transition-all"><Link size={18} /> Planilha Auto</button>
                <button onClick={exportToCsv} className="flex-1 md:flex-none bg-orange-600 text-white px-8 py-4 rounded-xl font-black text-xs uppercase flex items-center justify-center gap-2 shadow-lg hover:bg-orange-700 transition-all"><FileSpreadsheet size={18} /> CSV (Excel)</button>
              </div>
            </div>

            {showSyncConfig && (
              <div className="p-6 bg-orange-50 border-2 border-dashed border-orange-200 rounded-2xl animate-in slide-in-from-top-2">
                <div className="flex items-center justify-between mb-4">
                   <h4 className="text-xs font-black text-orange-600 uppercase tracking-widest flex items-center gap-2"><Code size={16}/> Sincronização Automática (Google Sheets)</h4>
                   <button onClick={() => setShowSyncConfig(false)} className="text-orange-400"><X size={18}/></button>
                </div>
                <p className="text-xs text-gray-600 mb-4 leading-relaxed font-bold">Insira a URL do Script de Execução do Google Apps Script para que cada pedido preencha automaticamente a planilha <b>Pedidos</b>.</p>
                <input 
                  type="text" 
                  value={syncScriptUrl} 
                  onChange={e => onSetSyncScriptUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-4 py-3 bg-white border border-orange-100 rounded-xl font-bold text-sm outline-none focus:ring-4 focus:ring-orange-200 mb-2"
                />
                <div className="bg-white p-3 rounded-lg border border-orange-100">
                   <p className="text-[9px] font-black text-gray-400 uppercase mb-2">Script sugerido para a planilha:</p>
                   <code className="text-[9px] block bg-gray-50 p-2 rounded whitespace-pre overflow-x-auto text-blue-600">
                     {`function doPost(e) {
  var sheet = SpreadsheetApp.openById("11t0e0P7BPvhMaImNgmEIr-7odkquei4YU9iZvtpfVFk").getSheetByName("Pedidos");
  var d = JSON.parse(e.postData.contents);
  sheet.appendRow([d.timestamp, d.workerRegistration, d.workerName, d.workerRole, d.mealType, d.mealOptionSelected, d.date]);
  return ContentService.createTextOutput("OK");
}`}
                   </code>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <StatCard label="Café da Manhã" value={stats.mealCounts['Café da Manhã']} color="amber" icon={<Coffee size={32}/>} onClick={() => handleStatCardClick('Café da Manhã')} />
            <StatCard label="Total Almoços" value={stats.mealCounts['Almoço']} color="orange" icon={<Sun size={32}/>} onClick={() => handleStatCardClick('Almoço')} />
            <StatCard label="Total Jantas" value={stats.mealCounts['Janta']} color="indigo" icon={<Moon size={32}/>} onClick={() => handleStatCardClick('Janta')} />
          </div>

          <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
             <div className="flex items-center justify-between mb-8">
               <h3 className="text-xl font-black font-display uppercase tracking-tight">Gráfico de Volume</h3>
               <div className="flex gap-4">
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-500"></div><span className="text-[10px] font-black uppercase text-gray-400">Café</span></div>
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-orange-500"></div><span className="text-[10px] font-black uppercase text-gray-400">Almoço</span></div>
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-indigo-500"></div><span className="text-[10px] font-black uppercase text-gray-400">Janta</span></div>
               </div>
             </div>
             <div className="h-80">
               <ResponsiveContainer width="100%" height="100%">
                 <BarChart data={stats.chartData} barSize={60}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                   <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: '900', fill: '#94a3b8'}} />
                   <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fontWeight: '900', fill: '#94a3b8'}} />
                   <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} />
                   <Bar dataKey="total" radius={[12, 12, 0, 0]}>
                     {stats.chartData.map((e, i) => <Cell key={`c-${i}`} fill={['#f59e0b', '#f97316', '#6366f1'][i]} />)}
                   </Bar>
                 </BarChart>
               </ResponsiveContainer>
             </div>
          </div>
        </div>
      )}

      {activeTab === 'menu' && (
        <div className="space-y-6 animate-in slide-in-from-bottom-2">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4 no-print">
            <div>
              <h3 className="text-xl font-black font-display uppercase leading-tight">Cardápio da Semana</h3>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Gestão de pratos e composições</p>
            </div>
            <button 
              onClick={handleAIAutoGenerate} 
              disabled={isGenerating} 
              className="bg-orange-600 text-white px-8 py-4 rounded-2xl font-black text-xs uppercase flex items-center gap-2 shadow-xl hover:bg-orange-700 disabled:opacity-50 transition-all"
            >
              {isGenerating ? <Loader2 className="animate-spin" size={18}/> : <Sparkles size={18}/>} Gerar Novo Cardápio com IA
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6">
            {menu.map(item => (
              <div key={item.id} className="bg-white p-8 rounded-3xl shadow-sm border-2 border-gray-50 transition-all hover:border-orange-200 page-break-inside-avoid relative group">
                <div className="flex justify-between items-center border-b border-gray-100 pb-4 mb-6">
                  <div className="flex items-center gap-4">
                    <div className="bg-orange-50 text-orange-600 p-3 rounded-2xl">
                      <Calendar size={24} />
                    </div>
                    <div>
                      <h4 className="text-xl font-black text-orange-600 uppercase font-display leading-none">{item.dayOfWeek}</h4>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mt-1">{getWeekDate(item.dayOfWeek)}</p>
                    </div>
                  </div>
                  <button onClick={() => startEditing(item)} className="no-print p-3 bg-gray-50 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded-xl transition-all flex items-center gap-2 font-black text-[10px] uppercase">
                    <Edit2 size={18} /> Editar Cardápio
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <MealList title="Café da Manhã" options={item.breakfastOptions} />
                  <MealList title="Almoço" options={item.lunchOptions} />
                  <MealList title="Janta" options={item.dinnerOptions} />
                </div>
              </div>
            ))}
          </div>

          {editingDayId && editFormData && (
            <div className="fixed inset-0 z-[60] bg-gray-900/80 backdrop-blur-md flex items-center justify-center p-4">
              <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden border-4 border-orange-600">
                <div className="bg-orange-600 p-6 text-white flex justify-between items-center">
                  <div>
                    <h3 className="text-xl font-black font-display uppercase tracking-tight leading-none">Editar: {editFormData.dayOfWeek}</h3>
                    <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mt-1">{getWeekDate(editFormData.dayOfWeek)}</p>
                  </div>
                  <button onClick={() => setEditingDayId(null)}><X size={28} /></button>
                </div>
                <div className="p-8 grid grid-cols-1 md:grid-cols-3 gap-8 max-h-[70vh] overflow-y-auto bg-gray-50">
                   <EditMealSection title="Café da Manhã" options={editFormData.breakfastOptions} onChange={(opts) => setEditFormData({...editFormData, breakfastOptions: opts})} />
                   <EditMealSection title="Almoço" options={editFormData.lunchOptions} onChange={(opts) => setEditFormData({...editFormData, lunchOptions: opts})} />
                   <EditMealSection title="Janta" options={editFormData.dinnerOptions} onChange={(opts) => setEditFormData({...editFormData, dinnerOptions: opts})} />
                </div>
                <div className="p-6 bg-white flex justify-end gap-3 border-t border-gray-100">
                  <button onClick={() => setEditingDayId(null)} className="px-8 py-4 font-black text-xs uppercase text-gray-400">Cancelar</button>
                  <button onClick={saveMenuChanges} className="bg-orange-600 text-white px-10 py-4 rounded-2xl font-black text-xs uppercase shadow-lg hover:bg-orange-700 transition-all"><Save size={18} className="inline mr-2" /> Salvar Alterações</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-6 animate-in slide-in-from-bottom-2">
           <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex gap-4 flex-wrap items-center no-print">
              <div className="relative flex-1 min-w-[250px]">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input type="text" placeholder="Pesquisar colaborador..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-xl font-bold focus:ring-4 focus:ring-orange-100 outline-none transition-all"/>
              </div>
              <div className="relative min-w-[200px]">
                <Filter className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <select value={mealFilter} onChange={e => setMealFilter(e.target.value as any)} className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-xl font-bold focus:ring-4 focus:ring-orange-100 outline-none appearance-none cursor-pointer">
                  <option value="Todos">Todas as Refeições</option>
                  <option value="Café da Manhã">Somente Café</option>
                  <option value="Almoço">Somente Almoço</option>
                  <option value="Janta">Somente Janta</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button onClick={() => {setSearchTerm(''); setMealFilter('Todos');}} className="bg-gray-200 text-gray-600 px-6 py-4 rounded-xl font-black text-xs uppercase shadow-sm flex items-center gap-2 hover:bg-gray-300 transition-all"><Eraser size={16} /> Limpar</button>
                <button onClick={exportToCsv} className="bg-orange-600 text-white px-6 py-4 rounded-xl font-black text-xs uppercase shadow-md flex items-center gap-2 hover:bg-orange-700 transition-all"><FileSpreadsheet size={16} /> CSV</button>
              </div>
           </div>
           
           <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden overflow-x-auto">
             <table className="w-full text-left min-w-[1000px]">
                <thead className="bg-gray-100 text-[10px] font-black text-gray-500 uppercase tracking-[0.15em]">
                   <tr>
                     <th className="px-6 py-6 border-r border-gray-200">Data</th>
                     <th className="px-6 py-6 border-r border-gray-200">Matrícula</th>
                     <th className="px-6 py-6 border-r border-gray-200">Colaborador</th>
                     <th className="px-6 py-6 border-r border-gray-200">Função</th>
                     <th className="px-6 py-6 bg-orange-50/50 border-r border-gray-200">Café</th>
                     <th className="px-6 py-6 bg-orange-50/50 border-r border-gray-200">Almoço</th>
                     <th className="px-6 py-6 bg-orange-50/50">Janta</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                   {filteredHistory.map((o, idx) => (
                     <tr key={idx} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 font-bold text-gray-400 text-[10px]">{o.date}</td>
                        <td className="px-6 py-4 font-black text-orange-600 text-xs">{o.registration}</td>
                        <td className="px-6 py-4 font-black text-gray-900 uppercase text-xs">{o.name}</td>
                        <td className="px-6 py-4 font-bold text-gray-500 uppercase text-[10px]">{o.role}</td>
                        <td className={`px-6 py-4 text-xs italic border-l border-gray-100 ${o.breakfast ? 'text-gray-900 font-bold' : 'text-gray-300'}`}>{o.breakfast || '-'}</td>
                        <td className={`px-6 py-4 text-xs italic border-l border-gray-100 ${o.lunch ? 'text-gray-900 font-bold' : 'text-gray-300'}`}>{o.lunch || '-'}</td>
                        <td className={`px-6 py-4 text-xs italic border-l border-gray-100 ${o.dinner ? 'text-gray-900 font-bold' : 'text-gray-300'}`}>{o.dinner || '-'}</td>
                     </tr>
                   ))}
                </tbody>
             </table>
           </div>
        </div>
      )}
    </div>
  );
};

const EditMealSection = ({ title, options, onChange }: { title: string, options: string[], onChange: (opts: string[]) => void }) => {
  const handleUpdateOption = (index: number, val: string) => {
    const newOpts = [...options];
    newOpts[index] = val;
    onChange(newOpts);
  };
  const addOption = () => onChange([...options, "Novo Prato"]);
  const removeOption = (index: number) => onChange(options.filter((_, i) => i !== index));
  return (
    <div className="space-y-4">
      <h5 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-2">
        {title === 'Almoço' ? <Sun size={14}/> : title === 'Janta' ? <Moon size={14}/> : <Coffee size={14}/>} {title}
      </h5>
      {options.map((opt, i) => (
        <div key={i} className="flex gap-2">
          <input type="text" value={opt} onChange={e => handleUpdateOption(i, e.target.value)} className="flex-1 px-4 py-3 bg-white border border-gray-200 rounded-xl font-bold text-sm focus:ring-2 focus:ring-orange-100 outline-none transition-all" />
          <button onClick={() => removeOption(i)} className="p-2 text-red-300 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
        </div>
      ))}
      <button onClick={addOption} className="w-full py-4 border-2 border-dashed border-gray-200 text-gray-400 hover:text-orange-500 rounded-xl text-[10px] font-black uppercase flex items-center justify-center gap-2 bg-white hover:border-orange-200 transition-all"><Plus size={14} /> Adicionar Opção</button>
    </div>
  );
};

const MealList = ({ title, options }: any) => (
  <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
    <h5 className="text-[10px] font-black text-gray-400 uppercase mb-4 tracking-widest border-b border-gray-200 pb-2">{title}</h5>
    <ul className="space-y-3">
      {options.map((o: string, i: number) => (
        <li key={i} className="text-xs font-bold text-gray-700 bg-white p-3 rounded-xl border border-gray-100 shadow-sm leading-tight italic font-sans transition-all hover:border-orange-200">"{o}"</li>
      ))}
      {options.length === 0 && <li className="text-[10px] text-gray-400 font-black uppercase tracking-tighter">Sem opções</li>}
    </ul>
  </div>
);

const TabButton = ({ active, onClick, icon, label }: any) => (
  <button onClick={onClick} className={`flex items-center gap-2 px-6 py-4 rounded-xl font-black text-xs uppercase transition-all ${active ? 'bg-orange-600 text-white shadow-lg' : 'text-gray-400 hover:bg-white hover:text-orange-600'}`}>
    {icon} {label}
  </button>
);

const StatCard = ({ label, value, color, icon, onClick }: any) => {
  const gradients = { 
    orange: 'from-orange-400 via-orange-500 to-orange-700', 
    indigo: 'from-indigo-500 via-indigo-600 to-indigo-800',
    amber: 'from-amber-400 via-amber-500 to-amber-600'
  };
  const iconBgs = {
    orange: 'bg-orange-800/20',
    indigo: 'bg-indigo-900/20',
    amber: 'bg-amber-800/20'
  };
  return (
    <div 
      onClick={onClick}
      className={`bg-gradient-to-br ${gradients[color as keyof typeof gradients]} p-8 rounded-[2.5rem] text-white shadow-2xl transform transition-all hover:scale-[1.03] cursor-pointer active:scale-95 duration-300 flex items-center justify-between border-b-8 border-black/10 group`}
    >
      <div>
        <p className="text-[11px] font-black opacity-90 uppercase tracking-[0.25em] mb-2">{label}</p>
        <p className="text-6xl font-display font-black tracking-tighter">{value}</p>
        <div className="mt-4 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
           <span className="text-[9px] font-black uppercase tracking-widest">Ver Detalhes</span>
           <ArrowRight size={12} />
        </div>
      </div>
      <div className={`p-6 rounded-3xl ${iconBgs[color as keyof typeof iconBgs]} backdrop-blur-sm shadow-inner transition-transform group-hover:rotate-12`}>
        {icon}
      </div>
    </div>
  );
};
