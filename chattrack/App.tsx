import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Star, CheckCircle2, Circle, X, Edit3, Save, ArrowUp, ArrowDown,
  Activity, Database, Palette, Wallet, Clock, Zap, Target, DollarSign,
  Calendar, TrendingUp, History, Download, Upload, PieChart, BarChart3,
  Layers, CreditCard, CalendarDays, Calculator
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Model, Shift } from './types';

const STORAGE_KEY_MODELS = 'chattrack_models_v12';
const STORAGE_KEY_SHIFTS = 'chattrack_shifts_v12';

const springConfig = { type: "spring", stiffness: 400, damping: 30 };

const DAY_NAMES = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];

const App: React.FC = () => {
  const [models, setModels] = useState<Model[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [isModelPanelOpen, setIsModelPanelOpen] = useState(false);
  const [isAvgCheckModalOpen, setIsAvgCheckModalOpen] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [sortType, setSortType] = useState<'date' | 'profit'>('date');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newModelName, setNewModelName] = useState('');
  const [newModelPercent, setNewModelPercent] = useState<number | ''>('');
  const [newModelColor, setNewModelColor] = useState('#8B5CF6');
  
  const [selectedModelId, setSelectedModelId] = useState('');
  const [shiftAmount, setShiftAmount] = useState<number | ''>('');
  const [shiftNote, setShiftNote] = useState('');
  const [shiftRating, setShiftRating] = useState(5);

  const [editAmount, setEditAmount] = useState<number>(0);
  const [editNote, setEditNote] = useState('');
  const [editRating, setEditRating] = useState(5);
  const [editDate, setEditDate] = useState('');

  useEffect(() => {
    const savedModels = localStorage.getItem(STORAGE_KEY_MODELS);
    const savedShifts = localStorage.getItem(STORAGE_KEY_SHIFTS);
    if (savedModels) setModels(JSON.parse(savedModels));
    if (savedShifts) setShifts(JSON.parse(savedShifts));
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_MODELS, JSON.stringify(models));
  }, [models]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(shifts));
  }, [shifts]);

  const handleExport = () => {
    const data = {
      models,
      shifts,
      exportDate: new Date().toISOString(),
      app: 'CHATTRACK'
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chattrack_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.models && json.shifts) {
          if (window.confirm('Это полностью заменит ваши текущие данные данными из файла. Продолжить?')) {
            setModels(json.models);
            setShifts(json.shifts);
          }
        }
      } catch (err) {
        alert('Ошибка при чтении файла.');
      }
      if (e.target) e.target.value = '';
    };
    reader.readAsText(file);
  };

  const stats = useMemo(() => {
    const totalGross = shifts.reduce((acc, s) => acc + s.amount, 0);
    const totalNet = shifts.reduce((acc, s) => acc + s.netAmount, 0);
    const unpaidShifts = shifts.filter(s => !s.isPaid);
    const unpaidNet = unpaidShifts.reduce((acc, s) => acc + s.netAmount, 0);
    const unpaidCount = unpaidShifts.length;
    const totalShiftsCount = shifts.length;
    const averageRating = totalShiftsCount > 0 ? shifts.reduce((acc, s) => acc + s.rating, 0) / totalShiftsCount : 0;
    const avgIncomePerShift = totalShiftsCount > 0 ? totalNet / totalShiftsCount : 0;
    const maxShift = shifts.length > 0 ? Math.max(...shifts.map(s => s.netAmount)) : 0;
    const paidTotal = totalNet - unpaidNet;
    const revenueRatio = totalGross > 0 ? (totalNet / totalGross) * 100 : 0;

    const modelPerformance = models.map(m => {
      const modelShifts = shifts.filter(s => s.modelId === m.id);
      const profit = modelShifts.reduce((acc, s) => acc + s.netAmount, 0);
      return { ...m, profit };
    }).sort((a, b) => b.profit - a.profit).slice(0, 3);

    const dayTotals = Array(7).fill(0);
    const dayCounts = Array(7).fill(0);
    shifts.forEach(s => {
      const dayIndex = new Date(s.date).getDay();
      dayTotals[dayIndex] += s.netAmount;
      dayCounts[dayIndex] += 1;
    });

    const populatedDays = dayTotals.map((profit, index) => ({ index, profit })).filter(d => d.profit > 0);
    const bestDay = populatedDays.length > 0 ? populatedDays.reduce((a, b) => a.profit > b.profit ? a : b) : null;
    const worstDay = populatedDays.length > 1 ? populatedDays.reduce((a, b) => a.profit < b.profit ? a : b) : null;

    const avgChecks = dayTotals.map((total, i) => dayCounts[i] > 0 ? total / dayCounts[i] : 0);

    return { 
      totalGross, totalNet, unpaidNet, unpaidCount, paidTotal, totalShiftsCount, 
      averageRating, avgIncomePerShift, maxShift, revenueRatio, modelPerformance,
      bestDay: bestDay ? DAY_NAMES[bestDay.index] : '—',
      worstDay: worstDay ? DAY_NAMES[worstDay.index] : '—',
      avgChecks
    };
  }, [shifts, models]);

  const sortedShifts = useMemo(() => {
    const result = [...shifts];
    return sortType === 'date' 
      ? result.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      : result.sort((a, b) => b.netAmount - a.netAmount);
  }, [shifts, sortType]);

  const chartData = useMemo(() => {
    const recentShifts = [...shifts].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()).slice(-20);
    const max = Math.max(...recentShifts.map(s => s.netAmount), 1);
    return recentShifts.map(s => ({
      id: s.id,
      amount: s.netAmount,
      percent: (s.netAmount / max) * 100,
      label: s.modelName,
      date: new Date(s.date).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
    }));
  }, [shifts]);

  const handleAddModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModelName || typeof newModelPercent !== 'number') return;
    setModels(prev => [...prev, { id: crypto.randomUUID(), name: newModelName, percentage: newModelPercent, color: newModelColor }]);
    setNewModelName(''); setNewModelPercent('');
  };

  const handleAddShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModelId || typeof shiftAmount !== 'number') return;
    const model = models.find(m => m.id === selectedModelId);
    if (!model) return;
    const netAmount = (shiftAmount * model.percentage) / 100;
    setShifts(prev => [{
      id: crypto.randomUUID(),
      modelId: model.id,
      modelName: model.name,
      amount: shiftAmount,
      netAmount,
      note: shiftNote,
      rating: shiftRating,
      date: new Date().toISOString(),
      isPaid: false
    }, ...prev]);
    setShiftAmount(''); setShiftNote(''); setShiftRating(5);
  };

  const startEditing = (shift: Shift) => {
    setEditingShiftId(shift.id);
    setEditAmount(shift.amount);
    setEditNote(shift.note);
    setEditRating(shift.rating);
    const date = new Date(shift.date);
    setEditDate(new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
  };

  const saveEdit = () => {
    if (!editingShiftId) return;
    setShifts(prev => prev.map(s => {
      if (s.id === editingShiftId) {
        const model = models.find(m => m.id === s.modelId);
        const percent = model ? model.percentage : (s.netAmount / s.amount) * 100;
        return { 
          ...s, amount: editAmount, note: editNote, rating: editRating, 
          date: new Date(editDate).toISOString(), netAmount: (editAmount * percent) / 100 
        };
      }
      return s;
    }));
    setEditingShiftId(null);
  };

  const deleteShiftPermanent = (id: string) => {
    if (window.confirm('Удалить смену навсегда?')) {
      setShifts(prev => prev.filter(s => s.id !== id));
      if (editingShiftId === id) setEditingShiftId(null);
    }
  };

  const deleteModelPermanent = (id: string) => {
    if (window.confirm('Удалить модель?')) setModels(prev => prev.filter(m => m.id !== id));
  };

  const togglePaid = (id: string) => setShifts(prev => prev.map(s => s.id === id ? { ...s, isPaid: !s.isPaid } : s));

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-10">
      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".json" className="hidden" />
      
      {/* MODAL: AVERAGE CHECK PER DAY */}
      <AnimatePresence>
        {isAvgCheckModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsAvgCheckModalOpen(false)} className="absolute inset-0 bg-black/60 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }} className="relative w-full max-w-md glass rounded-[40px] p-10 border border-white/10 shadow-2xl overflow-hidden">
               <div className="flex items-center justify-between mb-8">
                 <div className="flex items-center gap-3">
                   <div className="p-2 bg-purple-500/20 rounded-xl"><Calculator className="w-5 h-5 text-purple-400" /></div>
                   <h3 className="text-white font-black text-xs uppercase tracking-[0.3em]">Средний чек</h3>
                 </div>
                 <button onClick={() => setIsAvgCheckModalOpen(false)} className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-all"><X className="w-6 h-6" /></button>
               </div>
               
               <div className="space-y-4">
                 {DAY_NAMES.map((day, i) => {
                   const avg = stats.avgChecks[i];
                   const maxAvg = Math.max(...stats.avgChecks, 1);
                   return (
                     <div key={day} className="flex items-center gap-6">
                       <span className="text-[10px] font-black text-white/30 w-6">{day}</span>
                       <div className="flex-1 h-3 bg-white/[0.03] rounded-full overflow-hidden relative">
                         <motion.div initial={{ width: 0 }} animate={{ width: `${(avg / maxAvg) * 100}%` }} className={`h-full rounded-full ${avg > 0 ? 'bg-gradient-to-r from-purple-600 to-purple-400' : 'bg-transparent'}`} />
                       </div>
                       <span className="text-xs font-black text-white w-12 text-right">${avg.toFixed(0)}</span>
                     </div>
                   );
                 })}
               </div>
               
               <p className="mt-10 text-[9px] font-bold text-white/20 uppercase tracking-widest text-center leading-relaxed">
                 Показывает средний чистый доход (Net)<br/>за одну смену в конкретный день недели.
               </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={springConfig} className="relative w-full max-w-[1600px] z-10 flex flex-col md:flex-row h-auto md:h-[90vh] glass rounded-[40px] overflow-hidden border border-white/10">
        
        {/* MODELS DRAWER */}
        <AnimatePresence>
          {isModelPanelOpen && (
            <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={springConfig} className="absolute top-0 right-0 h-full w-[400px] bg-black border-l border-white/5 z-50 flex flex-col shadow-2xl">
              <div className="p-10 h-full flex flex-col">
                <div className="flex items-center justify-between mb-10">
                  <h3 className="text-white font-black text-xs uppercase tracking-[0.3em] flex items-center gap-2"><Database className="w-4 h-4 text-purple-500" /> База моделей</h3>
                  <button onClick={() => setIsModelPanelOpen(false)} className="hover:bg-white/5 p-2 rounded-xl text-white/40 hover:text-white transition-all"><X className="w-6 h-6" /></button>
                </div>
                <form onSubmit={handleAddModel} className="space-y-4 mb-10 p-6 bg-white/[0.03] border border-white/5 rounded-3xl">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2"><Palette className="w-3.5 h-3.5" /> Цвет</label>
                    <div className="color-picker-wrapper"><input type="color" value={newModelColor} onChange={(e) => setNewModelColor(e.target.value)} /></div>
                  </div>
                  <input type="text" placeholder="Имя" required value={newModelName} onChange={(e) => setNewModelName(e.target.value)} className="w-full input-dark" />
                  <div className="flex gap-2">
                    <input type="number" placeholder="%" required value={newModelPercent} onChange={(e) => setNewModelPercent(e.target.value === '' ? '' : parseInt(e.target.value))} className="w-24 input-dark" />
                    <button type="submit" className="flex-1 bg-white text-black rounded-2xl font-black text-[11px] uppercase tracking-widest hover:bg-purple-500 hover:text-white transition-all">Добавить</button>
                  </div>
                </form>
                <div className="flex-1 overflow-y-auto no-scrollbar space-y-3">
                  {models.map(m => (
                    <motion.div key={m.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="group flex items-center justify-between p-5 bg-white/[0.02] border border-transparent hover:border-white/10 rounded-2xl transition-all">
                       <div className="flex items-center gap-4">
                          <div className="w-2 h-7 rounded-full" style={{ backgroundColor: m.color }} />
                          <div><div className="text-white font-black text-sm">{m.name}</div><div className="text-white/30 text-[9px] font-bold uppercase">{m.percentage}%</div></div>
                       </div>
                       <button onClick={() => deleteModelPermanent(m.id)} className="p-2 text-white/20 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"><X className="w-5 h-5" /></button>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="px-10 py-10 flex items-center justify-between border-b border-white/5">
            <motion.div initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
               <h1 className="text-5xl font-black tracking-tighter text-white">chattrack</h1>
               <div className="text-[10px] font-black text-white/30 uppercase tracking-[0.4em] mt-1">Chatting Revenue Calculator</div>
            </motion.div>
            <div className="flex items-center gap-3">
              <div className="flex bg-white/[0.05] p-1 rounded-full border border-white/10">
                <button onClick={handleExport} title="Экспорт" className="p-3 text-white/40 hover:text-white rounded-full transition-all"><Download className="w-5 h-5" /></button>
                <button onClick={handleImportClick} title="Импорт" className="p-3 text-white/40 hover:text-white rounded-full transition-all"><Upload className="w-5 h-5" /></button>
              </div>
              <button onClick={() => setIsModelPanelOpen(true)} className="px-8 py-4 bg-white/[0.05] hover:bg-white text-white hover:text-black border border-white/10 rounded-full text-[10px] font-black uppercase tracking-[0.2em] transition-all">База моделей</button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto no-scrollbar p-10 space-y-12">
            <section className="glass p-10 rounded-[40px] border border-white/5">
              <div className="flex items-center gap-3 mb-8"><div className="w-1.5 h-4 bg-purple-500 rounded-full" /><h2 className="text-[10px] font-black text-white/30 uppercase tracking-[0.4em]">Добавить смену</h2></div>
              <form onSubmit={handleAddShift} className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
                <div className="md:col-span-3 space-y-3">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest ml-1">Модель</label>
                  <select required value={selectedModelId} onChange={(e) => setSelectedModelId(e.target.value)} className="custom-select w-full input-dark">
                    <option value="" className="bg-black">Выбрать...</option>
                    {models.map(m => <option key={m.id} value={m.id} className="bg-black">{m.name.toUpperCase()}</option>)}
                  </select>
                </div>
                <div className="md:col-span-3 space-y-3">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest ml-1">Гросс ($)</label>
                  <input type="number" required placeholder="0.00" value={shiftAmount} onChange={(e) => setShiftAmount(e.target.value === '' ? '' : parseFloat(e.target.value))} className="w-full input-dark text-xl font-black" />
                </div>
                <div className="md:col-span-3 space-y-3">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest ml-1">Заметка</label>
                  <input type="text" placeholder="..." value={shiftNote} onChange={(e) => setShiftNote(e.target.value)} className="w-full input-dark" />
                </div>
                <div className="md:col-span-3 space-y-3">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest ml-1">Рейтинг</label>
                  <div className="flex items-center gap-2 p-3 bg-white/[0.03] border border-white/5 rounded-2xl h-[58px]">
                    {[1,2,3,4,5].map(s => (
                      <button key={s} type="button" onClick={() => setShiftRating(s)} className={`transition-all transform hover:scale-125 ${shiftRating >= s ? 'text-purple-400' : 'text-white/10'}`}><Star className={`w-6 h-6 ${shiftRating >= s ? 'fill-current' : ''}`} /></button>
                    ))}
                  </div>
                </div>
                <div className="md:col-span-12 mt-2">
                  <button type="submit" disabled={!selectedModelId || shiftAmount === ''} className="w-full btn-volt py-6 rounded-2xl uppercase text-[11px] tracking-[0.5em] transition-all flex items-center justify-center gap-3 disabled:opacity-30">Добавить смену <Zap className="w-4 h-4 fill-current" /></button>
                </div>
              </form>
            </section>

            <section className="space-y-8">
               <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-l-2 border-purple-500 pl-6">
                 <h3 className="text-xs font-black text-white tracking-[0.4em] uppercase">История</h3>
                 <div className="flex items-center gap-2 bg-white/[0.03] p-1 rounded-2xl border border-white/5">
                   <button onClick={() => setSortType('date')} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${sortType === 'date' ? 'bg-white text-black' : 'text-white/40 hover:text-white'}`}><Calendar className="w-3 h-3" /> По дате</button>
                   <button onClick={() => setSortType('profit')} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${sortType === 'profit' ? 'bg-white text-black' : 'text-white/40 hover:text-white'}`}><TrendingUp className="w-3 h-3" /> По профиту</button>
                 </div>
               </div>

               <div className="overflow-x-auto min-h-[300px]">
                 <table className="w-full text-left border-collapse">
                   <thead><tr className="text-white/20 text-[10px] font-black uppercase tracking-[0.2em] border-b border-white/5"><th className="py-5 px-4"></th><th className="py-5 px-4">Дата</th><th className="py-5 px-4">Модель</th><th className="py-5 px-4 text-center">Гросс</th><th className="py-5 px-4 text-center">Профит</th><th className="py-5 px-4">КПД</th><th className="py-5 px-4 text-right"></th></tr></thead>
                   <tbody>
                    <AnimatePresence mode="popLayout">
                      {sortedShifts.map((s) => (
                        <motion.tr key={s.id} layout initial={{ opacity: 0 }} animate={{ opacity: s.isPaid ? 0.3 : 1 }} exit={{ opacity: 0 }} className="group border-b border-white/[0.02] hover:bg-white/[0.01]">
                          <td className="py-6 px-4"><button onClick={() => togglePaid(s.id)} className="p-1 hover:scale-110 transition-transform">{s.isPaid ? <CheckCircle2 className="w-6 h-6 text-green-500" /> : <Circle className="w-6 h-6 text-white/10" />}</button></td>
                          <td className="py-6 px-4 text-xs font-bold text-white/30">{editingShiftId === s.id ? <input type="datetime-local" value={editDate} onChange={(e) => setEditDate(e.target.value)} className="bg-black text-white text-[10px] p-2 border border-white/20 rounded-lg" /> : new Date(s.date).toLocaleDateString('ru-RU')}</td>
                          <td className="py-6 px-4"><div className="flex items-center gap-3"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: models.find(m => m.id === s.modelId)?.color || '#333' }} /><span className="text-sm font-black uppercase tracking-wider">{s.modelName}</span></div></td>
                          <td className="py-6 px-4 text-center text-xs font-black text-white/20">{editingShiftId === s.id ? <input type="number" value={editAmount} onChange={(e) => setEditAmount(parseFloat(e.target.value) || 0)} className="w-20 bg-black text-white text-xs p-2 border border-white/20 rounded-lg" /> : `$${s.amount.toLocaleString()}`}</td>
                          <td className="py-6 px-4 text-center"><span className="text-lg font-black">${s.netAmount.toFixed(2)}</span></td>
                          <td className="py-6 px-4">{editingShiftId === s.id ? <div className="flex gap-1">{[1,2,3,4,5].map(st => <button key={st} onClick={() => setEditRating(st)} className={editRating >= st ? 'text-purple-400' : 'text-white/10'}><Star className="w-3 h-3 fill-current" /></button>)}</div> : <div className="flex gap-0.5">{[1,2,3,4,5].map(st => <Star key={st} className={`w-3 h-3 ${s.rating >= st ? 'text-purple-400 fill-current' : 'text-white/5'}`} />)}</div>}</td>
                          <td className="py-6 px-4 text-right">
                             <div className="flex justify-end gap-3 items-center">
                                {editingShiftId === s.id ? (
                                   <><button onClick={saveEdit} className="text-green-500 hover:scale-125"><Save className="w-5 h-5" /></button><button onClick={() => setEditingShiftId(null)} className="text-white/40"><X className="w-5 h-5" /></button></>
                                ) : (
                                   <div className="flex gap-4 opacity-0 group-hover:opacity-100 transition-opacity"><button onClick={() => startEditing(s)} className="text-white/30 hover:text-white"><Edit3 className="w-5 h-5" /></button><button onClick={() => deleteShiftPermanent(s.id)} className="text-white/30 hover:text-red-500"><X className="w-6 h-6" /></button></div>
                                )}
                             </div>
                          </td>
                        </motion.tr>
                      ))}
                    </AnimatePresence>
                   </tbody>
                 </table>
                 {shifts.length === 0 && <div className="w-full py-20 flex flex-col items-center justify-center text-white/10 font-black tracking-[0.5em] uppercase"><History className="w-12 h-12 mb-4 opacity-5" />История пуста</div>}
               </div>
            </section>
          </main>
        </div>

        {/* ANALYTICS SIDEBAR */}
        <aside className="w-full md:w-[420px] bg-white text-black flex flex-col p-10 justify-between overflow-y-auto no-scrollbar relative shadow-[-20px_0_50px_rgba(0,0,0,0.2)]">
           <div className="space-y-10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3"><Activity className="w-4 h-4 text-black/20" /><h2 className="text-[10px] font-black text-black/30 uppercase tracking-[0.4em]">Статистика</h2></div>
                <div className="text-[10px] font-black px-3 py-1 bg-black text-white rounded-full uppercase tracking-widest">{stats.totalShiftsCount} СМЕН</div>
              </div>

              <div className="space-y-4">
                 <div className="text-[10px] font-black text-black/30 uppercase tracking-widest">Профит (Total Net)</div>
                 <motion.div key={stats.totalNet} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-8xl font-black leading-none tracking-tighter text-purple-600 flex items-start">
                    <span className="text-2xl mt-4 mr-1 text-purple-300">$</span>
                    {stats.totalNet.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                 </motion.div>
              </div>

              <div className="p-6 bg-neutral-50 rounded-[32px] border border-black/5 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-[9px] font-black text-black/40 uppercase tracking-widest">КПД системы</span>
                  <span className="text-xs font-black text-purple-600">{stats.revenueRatio.toFixed(1)}%</span>
                </div>
                <div className="w-full h-1.5 bg-black/5 rounded-full overflow-hidden">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${stats.revenueRatio}%` }} className="h-full bg-purple-500" />
                </div>
              </div>

              {/* DAYS & AVG CHECK BUTTON */}
              <div className="p-6 bg-neutral-50 rounded-[32px] border border-black/5 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5 text-black/20" /><h3 className="text-[10px] font-black text-black/40 uppercase tracking-widest">Дни недели</h3></div>
                  <button 
                    onClick={() => setIsAvgCheckModalOpen(true)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-black text-white rounded-full text-[8px] font-black uppercase tracking-widest hover:bg-purple-600 transition-all active:scale-95"
                  >
                    <Calculator className="w-2.5 h-2.5" /> Ср. чек
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <div className="text-[8px] font-black text-black/30 uppercase tracking-widest mb-1 italic">Лучший день</div>
                    <div className="flex items-center gap-2"><div className="px-2 py-0.5 bg-green-500 text-white text-[10px] font-black rounded">{stats.bestDay}</div><TrendingUp className="w-3 h-3 text-green-500" /></div>
                  </div>
                  <div>
                    <div className="text-[8px] font-black text-black/30 uppercase tracking-widest mb-1 italic">Слабый день</div>
                    <div className="flex items-center gap-2"><div className="px-2 py-0.5 bg-neutral-200 text-black/40 text-[10px] font-black rounded">{stats.worstDay}</div><TrendingUp className="w-3 h-3 text-black/10 rotate-180" /></div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                 <div className="p-6 bg-green-50 rounded-[32px] border border-green-100/50">
                    <div className="flex items-center gap-2 mb-2"><CreditCard className="w-3 h-3 text-green-400" /><span className="text-[8px] font-black text-green-400 uppercase tracking-widest">К ВЫПЛАТЕ</span></div>
                    <div className="text-xl font-black text-green-600 leading-tight">${stats.unpaidNet.toLocaleString()}</div>
                 </div>
                 <div className="p-6 bg-neutral-50 rounded-[32px] border border-black/5">
                    <div className="flex items-center gap-2 mb-2"><Layers className="w-3 h-3 text-black/20" /><span className="text-[8px] font-black text-black/30 uppercase tracking-widest">Оборот</span></div>
                    <div className="text-xl font-black leading-tight">${stats.totalGross.toLocaleString()}</div>
                 </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-2"><PieChart className="w-3.5 h-3.5 text-black/20" /><h3 className="text-[10px] font-black text-black/40 uppercase tracking-widest">Топ Модели</h3></div>
                <div className="space-y-3">
                  {stats.modelPerformance.map((m, i) => (
                    <div key={m.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-3"><span className="text-[9px] font-black text-black/10">0{i+1}</span><div className="w-1.5 h-4 rounded-full" style={{ backgroundColor: m.color }} /><span className="text-[10px] font-bold uppercase tracking-wider">{m.name}</span></div>
                      <div className="text-[10px] font-black">${m.profit.toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8 border-t border-black/5 pt-8">
                 <div><div className="flex items-center gap-2 mb-1"><Target className="w-3 h-3 text-black/30" /><span className="text-[8px] font-black text-black/30 uppercase tracking-widest">Рекорд</span></div><div className="text-xl font-black tracking-tighter">${stats.maxShift.toFixed(0)}</div></div>
                 <div><div className="flex items-center gap-2 mb-1"><BarChart3 className="w-3 h-3 text-black/30" /><span className="text-[8px] font-black text-black/30 uppercase tracking-widest">Среднее</span></div><div className="text-xl font-black tracking-tighter">${stats.avgIncomePerShift.toFixed(0)}</div></div>
              </div>
           </div>

           <div className="pt-10 border-t-2 border-black border-dashed space-y-4 mt-auto">
              <div className="flex justify-between items-center text-[10px] font-black text-black/30 uppercase tracking-[0.4em]"><span>Эффективность</span><span className="text-black font-black text-lg">{stats.averageRating.toFixed(1)}</span></div>
              <div className="w-full h-1 bg-neutral-100 rounded-full overflow-hidden">
                <motion.div initial={{ width: 0 }} animate={{ width: `${(stats.averageRating / 5) * 100}%` }} className="h-full bg-black" />
              </div>
           </div>
        </aside>
      </motion.div>
    </div>
  );
};

export default App;