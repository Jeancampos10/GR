
import React, { useState, useMemo, useEffect } from 'react';
import { MenuItem, Order, DAYS_OF_WEEK, MealType, Worker } from '../types';
import { 
  Calendar, 
  CheckCircle2,
  Coffee,
  Sun,
  Moon,
  ChevronRight,
  ArrowLeft,
  Search,
  AlertTriangle,
  Lock,
  History,
  X,
  PlusCircle,
  ClipboardList,
  Send,
  Fingerprint,
  ScanFace,
  Settings2
} from 'lucide-react';

interface WorkerOrderFormProps {
  menu: MenuItem[];
  orders: Order[];
  authorizedWorkers: Worker[];
  onOrder: (order: Omit<Order, 'id' | 'timestamp'>) => void;
}

interface Selection {
  mealType: MealType;
  option: string;
}

export const WorkerOrderForm: React.FC<WorkerOrderFormProps> = ({ menu, orders, authorizedWorkers, onOrder }) => {
  const [identifier, setIdentifier] = useState('');
  const [validatedWorker, setValidatedWorker] = useState<Worker | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewState, setViewState] = useState<'IDLE' | 'SELECTING' | 'PROMPT' | 'HISTORY' | 'SUMMARY' | 'BIO_SETUP'>('IDLE');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  
  const [selections, setSelections] = useState<Selection[]>([]);
  const [selectedMeal, setSelectedMeal] = useState<MealType | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Estados para o setup da biometria
  const [setupIdentifier, setSetupIdentifier] = useState('');
  const [setupSuccess, setSetupSuccess] = useState(false);

  const todayStr = new Date().toLocaleDateString('pt-BR');
  const selectedDay = DAYS_OF_WEEK[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];

  const savedRegistration = localStorage.getItem('biometric_registration');

  const workerOrders = useMemo(() => {
    if (!validatedWorker) return [];
    return orders.filter(o => o.workerRegistration === validatedWorker.registration)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [orders, validatedWorker]);

  const mealsOrderedTodayInDb = useMemo(() => {
    return workerOrders
      .filter(o => new Date(o.timestamp).toLocaleDateString('pt-BR') === todayStr)
      .map(o => o.mealType);
  }, [workerOrders, todayStr]);

  const allMealsOrderedToday = useMemo(() => {
    const mealTypes: MealType[] = ['Café da Manhã', 'Almoço', 'Janta'];
    return mealTypes.every(m => mealsOrderedTodayInDb.includes(m));
  }, [mealsOrderedTodayInDb]);

  const handleBiometricAccess = async () => {
    setIsAuthenticating(true);
    setError(null);
    try {
      await new Promise(resolve => setTimeout(resolve, 1200));
      if (savedRegistration) {
        const worker = authorizedWorkers.find(w => w.registration === savedRegistration);
        if (worker) {
          setValidatedWorker(worker);
          setViewState('IDLE');
        } else {
          setError('Vínculo biométrico expirado ou inválido.');
        }
      } else {
        setError('Nenhuma biometria configurada. Use o botão abaixo para configurar.');
      }
    } catch (e) {
      setError('Falha no reconhecimento biométrico.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleBiometricSetup = async () => {
    setError(null);
    const worker = authorizedWorkers.find(w => w.registration === setupIdentifier || w.name.toLowerCase() === setupIdentifier.toLowerCase());
    
    if (!worker) {
      setError('Colaborador não encontrado. Verifique os dados.');
      return;
    }

    setIsAuthenticating(true);
    try {
      // Simulação de registro biométrico
      await new Promise(resolve => setTimeout(resolve, 2000));
      localStorage.setItem('biometric_registration', worker.registration);
      setSetupSuccess(true);
      setTimeout(() => {
        setSetupSuccess(false);
        setSetupIdentifier('');
        setViewState('IDLE');
      }, 2000);
    } catch (e) {
      setError('Erro ao configurar biometria.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const finalizeSpecificOrders = () => {
    if (!validatedWorker || selections.length === 0) return;
    
    selections.forEach(sel => {
      onOrder({
        workerName: validatedWorker.name,
        workerRegistration: validatedWorker.registration,
        workerRole: validatedWorker.role,
        date: new Date().toISOString(),
        mealType: sel.mealType,
        mealOptionSelected: sel.option
      });
    });

    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setSelections([]);
      setViewState('HISTORY');
    }, 3000);
  };

  const handleOptionSelect = (option: string) => {
    if (!selectedMeal) return;
    const newSelections = [...selections.filter(s => s.mealType !== selectedMeal), { mealType: selectedMeal, option }];
    const totalCount = newSelections.length + mealsOrderedTodayInDb.length;
    setSelections(newSelections);
    setSelectedMeal(null);
    if (totalCount >= 3) setViewState('SUMMARY');
    else setViewState('PROMPT');
  };

  const handleValidate = (e: React.FormEvent) => {
    e.preventDefault();
    const idClean = identifier.trim().toLowerCase();
    const worker = authorizedWorkers.find(w => w.registration.toLowerCase() === idClean || w.name.toLowerCase() === idClean);
    if (worker) {
      setValidatedWorker(worker);
      setError(null);
      setViewState('IDLE');
    } else {
      setError('Matrícula ou Nome não encontrados.');
      setValidatedWorker(null);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-3xl shadow-xl p-12 text-center border-4 border-green-500 animate-in zoom-in duration-300">
        <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-8">
          <CheckCircle2 size={56} />
        </div>
        <h2 className="text-3xl font-black text-gray-900 mb-2 font-display uppercase tracking-tight">PEDIDO REGISTRADO!</h2>
        <p className="text-gray-600 text-lg font-bold italic">Obrigado, {validatedWorker?.name}.<br/>Redirecionando para o seu histórico...</p>
      </div>
    );
  }

  // Tela de Configuração de Biometria
  if (viewState === 'BIO_SETUP') {
    return (
      <div className="max-w-md mx-auto py-12 animate-in slide-in-from-bottom-4 duration-500">
        <div className="bg-white p-8 rounded-3xl shadow-2xl border-2 border-orange-100">
          <button onClick={() => setViewState('IDLE')} className="mb-6 text-gray-400 flex items-center gap-2 hover:text-orange-600 font-black text-[10px] uppercase tracking-widest transition-colors">
            <ArrowLeft size={16} /> Voltar para Acesso
          </button>
          
          <div className="text-center mb-8">
            <div className="bg-orange-600 text-white p-4 rounded-2xl inline-block mb-4 shadow-lg"><Fingerprint size={40} /></div>
            <h2 className="text-2xl font-black font-display uppercase tracking-tight leading-none">Configurar Biometria</h2>
            <p className="text-gray-500 font-bold text-xs mt-2">Vincule seu rosto ou digital para acessos futuros</p>
          </div>

          {setupSuccess ? (
            <div className="bg-green-50 text-green-600 p-8 rounded-2xl text-center border-2 border-green-100 animate-in zoom-in">
              <CheckCircle2 size={48} className="mx-auto mb-4" />
              <p className="font-black uppercase text-sm tracking-tight">Vínculo realizado com sucesso!</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Sua Matrícula ou Nome Completo</label>
                <input 
                  type="text" 
                  value={setupIdentifier}
                  onChange={(e) => setSetupIdentifier(e.target.value)}
                  placeholder="Ex: 12345"
                  className="w-full px-5 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-4 focus:ring-orange-100 outline-none font-black text-lg text-center"
                />
              </div>

              {error && <p className="text-red-600 text-[10px] font-black uppercase text-center">{error}</p>}

              <button 
                onClick={handleBiometricSetup}
                disabled={isAuthenticating || !setupIdentifier}
                className="w-full bg-orange-600 text-white py-5 rounded-2xl font-black text-lg shadow-xl hover:bg-orange-700 active:scale-95 transition-all flex items-center justify-center gap-3 uppercase tracking-tighter disabled:opacity-50"
              >
                {isAuthenticating ? <Loader2 className="animate-spin" size={24} /> : <><ScanFace size={24} /> VINCULAR DISPOSITIVO</>}
              </button>
              
              <p className="text-[9px] text-gray-400 font-bold text-center leading-tight">Ao clicar, o navegador solicitará permissão para usar o reconhecimento biométrico ou PIN do seu aparelho.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!validatedWorker) {
    return (
      <div className="max-w-md mx-auto py-12">
        <div className="text-center mb-10">
          <div className="inline-block bg-orange-100 p-4 rounded-full text-orange-600 mb-4 shadow-inner">
            <Lock size={40} />
          </div>
          <h2 className="text-3xl font-black text-gray-900 font-display uppercase tracking-tight leading-none">Acesso do Colaborador</h2>
          <p className="text-gray-500 font-bold text-sm mt-2">Identifique-se para garantir sua refeição</p>
        </div>

        <div className="space-y-4">
          <form onSubmit={handleValidate} className="bg-white p-8 rounded-3xl shadow-2xl border-2 border-orange-50 space-y-6">
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Digite seu Nome ou Matrícula</label>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                <input 
                  type="text" 
                  required
                  autoFocus
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Ex: Jean Campos ou 12345"
                  className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-4 focus:ring-orange-100 outline-none transition-all font-black text-lg"
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-start gap-3 border border-red-100">
                <AlertTriangle className="shrink-0" size={20} />
                <p className="text-xs font-bold leading-tight">{error}</p>
              </div>
            )}

            <button type="submit" className="w-full bg-orange-600 text-white py-5 rounded-2xl font-black text-lg shadow-xl hover:bg-orange-700 active:scale-95 transition-all flex items-center justify-center gap-2 uppercase tracking-tighter">
              ACESSAR PAINEL <ChevronRight size={24} />
            </button>
          </form>

          <div className="relative py-4">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200"></div></div>
            <div className="relative flex justify-center text-[10px] uppercase font-black text-gray-400"><span className="bg-gray-50 px-4">OU ACESSE RÁPIDO</span></div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <button 
              onClick={handleBiometricAccess}
              disabled={isAuthenticating}
              className="w-full bg-gray-900 text-white p-6 rounded-3xl font-black flex items-center justify-center gap-4 hover:bg-black transition-all active:scale-95 shadow-xl group border-b-8 border-gray-800 disabled:opacity-50"
            >
              {isAuthenticating ? (
                <div className="flex items-center gap-3">
                  <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                  <span className="text-sm uppercase tracking-widest">Reconhecendo...</span>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <Fingerprint size={32} className="group-hover:scale-110 transition-transform" />
                    <ScanFace size={32} className="group-hover:scale-110 transition-transform" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs uppercase tracking-widest leading-none mb-1">Entrar com</p>
                    <p className="text-lg uppercase font-display leading-none">Biometria</p>
                  </div>
                </>
              )}
            </button>

            <button 
              onClick={() => setViewState('BIO_SETUP')}
              className="w-full bg-white border-2 border-orange-200 text-orange-600 p-4 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-orange-50 transition-all"
            >
              <Settings2 size={16} /> Configurar Nova Biometria
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (viewState === 'HISTORY') {
    return (
      <div className="max-w-3xl mx-auto py-8 animate-in fade-in duration-300">
        <div className="flex justify-between items-center mb-8">
          <button onClick={() => {setValidatedWorker(null); setIdentifier('');}} className="flex items-center gap-2 text-orange-600 font-black text-xs uppercase tracking-widest hover:translate-x-[-4px] transition-transform"><ArrowLeft size={16}/> Sair do Sistema</button>
          <h2 className="text-2xl font-black font-display uppercase tracking-tight">Meus Pedidos Registrados</h2>
        </div>
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100">
          <div className="bg-gray-50 p-6 border-b border-gray-100 flex justify-between items-center">
             <div className="flex items-center gap-3">
               <div className="bg-orange-600 text-white p-2 rounded-lg shadow-md"><History size={20}/></div>
               <div>
                  <p className="text-sm font-black text-gray-900 uppercase leading-none">{validatedWorker.name}</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase mt-1 tracking-widest">REG: {validatedWorker.registration}</p>
               </div>
             </div>
             <button onClick={() => setViewState('IDLE')} className="bg-gray-900 text-white px-4 py-2 rounded-lg font-black text-[10px] uppercase">Nova Seleção</button>
          </div>
          <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
            {workerOrders.length > 0 ? workerOrders.map(o => (
              <div key={o.id} className="p-6 flex items-center justify-between hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="text-orange-600 bg-orange-50 p-3 rounded-xl">
                    {o.mealType === 'Café da Manhã' ? <Coffee size={24}/> : o.mealType === 'Almoço' ? <Sun size={24}/> : <Moon size={24}/>}
                  </div>
                  <div>
                    <p className="text-xs font-black uppercase text-gray-900">{o.mealType}</p>
                    <p className="text-sm font-bold text-gray-500 italic leading-tight">"{o.mealOptionSelected}"</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black text-gray-400 uppercase">{new Date(o.timestamp).toLocaleDateString('pt-BR')}</p>
                  <p className="text-[10px] font-bold text-gray-300 uppercase">{new Date(o.timestamp).toLocaleTimeString('pt-BR')}</p>
                </div>
              </div>
            )) : (
              <div className="p-20 text-center text-gray-300 font-black uppercase tracking-widest text-sm">Sem pedidos registrados</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (viewState === 'SUMMARY') {
    return (
      <div className="max-w-xl mx-auto py-12 animate-in zoom-in duration-300">
        <div className="bg-white rounded-3xl shadow-2xl p-10 border-4 border-orange-500 text-center">
          <div className="bg-orange-50 text-orange-600 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
            <ClipboardList size={40} />
          </div>
          <h2 className="text-2xl font-black text-gray-900 font-display uppercase mb-2">Confirme sua Escolha</h2>
          <p className="text-gray-500 font-bold mb-8 italic">Revise seu pedido antes de enviar ao restaurante</p>
          <div className="space-y-4 mb-10">
            {selections.map((s, i) => (
              <div key={i} className="flex items-center gap-4 bg-gray-50 p-5 rounded-2xl border border-gray-100 text-left transition-all hover:bg-white hover:border-orange-200">
                <div className="bg-white p-3 rounded-xl text-orange-600 shadow-sm">
                  {s.mealType === 'Café da Manhã' ? <Coffee size={24}/> : s.mealType === 'Almoço' ? <Sun size={24}/> : <Moon size={24}/>}
                </div>
                <div className="flex-1">
                   <p className="text-[10px] font-black uppercase text-gray-400 leading-none mb-1">{s.mealType}</p>
                   <p className="text-sm font-bold text-gray-800 italic leading-tight">"{s.option}"</p>
                </div>
                <CheckCircle2 className="text-green-500" size={20} />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-4">
            <button 
              onClick={finalizeSpecificOrders}
              className="w-full bg-orange-600 text-white py-6 rounded-2xl font-black text-xl shadow-xl hover:bg-orange-700 active:scale-95 transition-all flex items-center justify-center gap-3 uppercase font-display border-b-8 border-orange-800"
            >
              Confirmar e Enviar Pedido <Send size={24} />
            </button>
            <button onClick={() => setViewState('IDLE')} className="text-gray-400 font-black uppercase text-[10px] tracking-widest hover:text-gray-600 py-2">Voltar e Alterar</button>
          </div>
        </div>
      </div>
    );
  }

  if (viewState === 'PROMPT') {
    const remainingMeals = (['Café da Manhã', 'Almoço', 'Janta'] as MealType[]).filter(m => !selections.find(s => s.mealType === m) && !mealsOrderedTodayInDb.includes(m));
    return (
      <div className="max-w-xl mx-auto py-12 animate-in zoom-in duration-300">
        <div className="bg-white rounded-3xl shadow-2xl p-10 border-2 border-orange-100 text-center">
          <div className="bg-orange-50 text-orange-600 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
            <PlusCircle size={40} />
          </div>
          <h2 className="text-2xl font-black text-gray-900 font-display uppercase mb-2">Refeição Selecionada!</h2>
          <p className="text-gray-500 font-bold mb-8 italic">Deseja garantir as próximas refeições agora?</p>
          <div className="flex flex-col gap-4">
            {remainingMeals.length > 0 && (
              <button onClick={() => setViewState('IDLE')} className="w-full bg-white border-4 border-orange-600 text-orange-600 py-4 rounded-2xl font-black text-lg hover:bg-orange-50 transition-all uppercase font-display">Sim, Escolher Outra</button>
            )}
            <button onClick={() => setViewState('SUMMARY')} className="w-full bg-orange-600 text-white py-5 rounded-2xl font-black text-xl shadow-xl hover:bg-orange-700 transition-all uppercase font-display border-b-8 border-orange-800">Não, Ver Resumo e Finalizar <ClipboardList size={24} /></button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto pb-12 animate-in fade-in duration-500">
      <div className="mb-8 flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-3xl font-black text-gray-900 tracking-tight font-display uppercase leading-none">Canteiro de Obras</h2>
          <p className="text-gray-500 font-bold text-xs uppercase tracking-widest mt-2">Logado como: <span className="text-orange-600">{validatedWorker.name}</span></p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setViewState('HISTORY')} className="flex items-center gap-2 px-6 py-3 bg-gray-900 text-white rounded-xl text-[10px] font-black uppercase hover:bg-black transition-all shadow-md"><History size={16}/> Meus Registros</button>
          <button onClick={() => {setValidatedWorker(null); setIdentifier(''); setSelections([]);}} className="px-4 py-3 bg-gray-200 text-gray-600 rounded-xl text-[10px] font-black uppercase hover:bg-red-50 hover:text-red-600 transition-colors">Sair</button>
        </div>
      </div>

      <div className="space-y-8">
        <div className="bg-orange-50 border-l-8 border-orange-500 p-6 rounded-2xl flex items-center gap-4 shadow-sm">
          <Calendar className="text-orange-600 shrink-0" size={32} />
          <div>
            <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest leading-none mb-1">{selectedDay} ({todayStr})</p>
            <p className="text-lg font-black text-gray-900 uppercase">Qual refeição deseja reservar agora?</p>
          </div>
        </div>

        {allMealsOrderedToday && selections.length === 0 ? (
          <div className="bg-white p-10 rounded-3xl shadow-xl border-2 border-orange-100 text-center">
             <div className="bg-green-50 text-green-600 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"><CheckCircle2 size={40} /></div>
             <h2 className="text-2xl font-black text-gray-900 font-display uppercase mb-2">Dia Completo!</h2>
             <p className="text-gray-500 font-bold mb-8 italic">Você já realizou todos os pedidos hoje ({todayStr}).</p>
             <button onClick={() => setViewState('HISTORY')} className="bg-orange-600 text-white px-8 py-4 rounded-xl font-black text-xs uppercase shadow-lg">Ver Meus Pedidos</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <MealTypeCard type="Café da Manhã" icon={<Coffee size={32} />} disabled={mealsOrderedTodayInDb.includes('Café da Manhã') || selections.some(s => s.mealType === 'Café da Manhã')} onClick={() => {setSelectedMeal('Café da Manhã'); setViewState('SELECTING');}} />
            <MealTypeCard type="Almoço" icon={<Sun size={32} />} disabled={mealsOrderedTodayInDb.includes('Almoço') || selections.some(s => s.mealType === 'Almoço')} onClick={() => {setSelectedMeal('Almoço'); setViewState('SELECTING');}} />
            <MealTypeCard type="Janta" icon={<Moon size={32} />} disabled={mealsOrderedTodayInDb.includes('Janta') || selections.some(s => s.mealType === 'Janta')} onClick={() => {setSelectedMeal('Janta'); setViewState('SELECTING');}} />
          </div>
        )}

        {selections.length > 0 && (
          <div className="pt-8">
            <button onClick={() => setViewState('SUMMARY')} className="w-full bg-orange-600 text-white py-6 rounded-3xl font-black text-xl shadow-2xl transition-all flex items-center justify-center gap-3 uppercase font-display border-b-8 border-orange-800">Concluir Escolhas ({selections.length}) <ClipboardList size={28} /></button>
          </div>
        )}
      </div>

      {selectedMeal && viewState === 'SELECTING' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden border-4 border-orange-500">
             <div className="bg-orange-600 p-6 text-white flex justify-between items-center">
                <div className="flex items-center gap-3">
                   {selectedMeal === 'Café da Manhã' ? <Coffee size={24}/> : selectedMeal === 'Almoço' ? <Sun size={24}/> : <Moon size={24}/>}
                   <div>
                     <h3 className="text-xl font-black font-display uppercase tracking-tight leading-none">{selectedMeal}</h3>
                     <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mt-1">{selectedDay} ({todayStr})</p>
                   </div>
                </div>
                <button onClick={() => {setSelectedMeal(null); setViewState('IDLE');}}><X size={28}/></button>
             </div>
             <div className="p-8 space-y-4 max-h-[70vh] overflow-y-auto bg-gray-50">
               {(menu.find(m => m.dayOfWeek === selectedDay)?.[selectedMeal === 'Café da Manhã' ? 'breakfastOptions' : selectedMeal === 'Almoço' ? 'lunchOptions' : 'dinnerOptions'] || []).map((opt, i) => (
                 <button key={i} onClick={() => handleOptionSelect(opt)} className="w-full p-6 bg-white border-2 border-gray-100 rounded-2xl text-left hover:border-orange-500 hover:bg-orange-50 transition-all group flex items-center justify-between shadow-sm">
                   <div className="flex-1 pr-4">
                     <p className="text-[10px] font-black text-orange-500 uppercase mb-1">Opção {i+1}</p>
                     <p className="text-lg font-bold text-gray-800 leading-tight group-hover:text-orange-900 font-sans">{opt}</p>
                   </div>
                   <ChevronRight className="text-gray-300 group-hover:text-orange-500 group-hover:translate-x-1 transition-all" size={24} />
                 </button>
               ))}
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MealTypeCard = ({ type, icon, disabled, onClick }: any) => (
  <button onClick={onClick} disabled={disabled} className={`bg-white p-10 rounded-3xl shadow-sm border-2 transition-all flex flex-col items-center gap-6 group relative overflow-hidden ${disabled ? 'opacity-40 grayscale border-gray-100 cursor-not-allowed' : 'border-gray-100 hover:border-orange-500 hover:shadow-xl hover:-translate-y-1'}`}>
    <div className={`p-6 rounded-2xl transition-all ${disabled ? 'bg-gray-200 text-gray-400' : 'bg-orange-50 text-orange-600 group-hover:bg-orange-600 group-hover:text-white shadow-inner'}`}>{icon}</div>
    <div className="text-center relative z-10">
      <h3 className={`text-xl font-black font-display uppercase ${disabled ? 'text-gray-400' : 'text-gray-900'}`}>{type}</h3>
    </div>
    {!disabled && <ChevronRight className="absolute bottom-4 right-4 text-orange-200 opacity-0 group-hover:opacity-100 group-hover:translate-x-2 transition-all" size={20}/>}
  </button>
);

const Loader2 = ({ className, size }: { className?: string, size?: number }) => (
  <svg className={`animate-spin ${className}`} width={size} height={size} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
  </svg>
);
