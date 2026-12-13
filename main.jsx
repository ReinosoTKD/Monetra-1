import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const KEY = 'monetra-local-v1';
const categories = ['Alimentación','Transporte','Hogar','Salud','Entretenimiento','Compras','Suscripciones','Viajes','Educación','Salario','Otros'];
const palettes = ['#7968e8','#2878df','#159b78','#df8847','#d65e88','#354765'];

const initial = {
  transactions: [],
  prefs: { accent:'#7968e8', currency:'USD', chart:true, recent:true, compact:false, name:'' }
};

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    return saved ? {
      transactions: Array.isArray(saved.transactions) ? saved.transactions : [],
      prefs: { ...initial.prefs, ...(saved.prefs || {}) }
    } : initial;
  } catch { return initial; }
}
function money(value, currency) {
  try {
    return new Intl.NumberFormat('es-EC', { style:'currency', currency, maximumFractionDigits:2 }).format(Number(value) || 0);
  } catch { return `${currency} ${(Number(value)||0).toFixed(2)}`; }
}
function dateLabel(date) {
  if (!date) return '';
  return new Date(`${date}T12:00:00`).toLocaleDateString('es-EC', {day:'2-digit',month:'short',year:'numeric'});
}
function App() {
  const [data, setData] = useState(loadData);
  const [tab, setTab] = useState('home');
  const [modal, setModal] = useState(false);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ type:'expense', title:'', amount:'', category:'Alimentación', date:new Date().toISOString().slice(0,10), notes:'' });
  const [toast, setToast] = useState('');

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(data)); }, [data]);
  useEffect(() => { document.documentElement.style.setProperty('--accent', data.prefs.accent); }, [data.prefs.accent]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const transactions = data.transactions;
  const prefs = data.prefs;
  const updatePrefs = patch => setData(d => ({...d, prefs:{...d.prefs,...patch}}));
  const income = transactions.filter(x=>x.type==='income').reduce((s,x)=>s+Number(x.amount),0);
  const expenses = transactions.filter(x=>x.type==='expense').reduce((s,x)=>s+Number(x.amount),0);
  const balance = income-expenses;
  const filtered = useMemo(() => transactions
    .filter(x => typeFilter==='all' || x.type===typeFilter)
    .filter(x => `${x.title} ${x.category} ${x.notes||''}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a,b)=>b.date.localeCompare(a.date) || b.createdAt-a.createdAt), [transactions,query,typeFilter]);

  const months = useMemo(() => {
    const result = [];
    const now = new Date();
    for (let i=5;i>=0;i--) {
      const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      const items = transactions.filter(x=>x.date?.startsWith(key));
      result.push({
        label: d.toLocaleDateString('es-EC',{month:'short'}).replace('.',''),
        income: items.filter(x=>x.type==='income').reduce((s,x)=>s+Number(x.amount),0),
        expense: items.filter(x=>x.type==='expense').reduce((s,x)=>s+Number(x.amount),0)
      });
    }
    return result;
  }, [transactions]);
  const maxBar = Math.max(1,...months.flatMap(m=>[m.income,m.expense]));

  function openNew() {
    setEditing(null);
    setForm({type:'expense',title:'',amount:'',category:'Alimentación',date:new Date().toISOString().slice(0,10),notes:''});
    setModal(true);
  }
  function openEdit(item) {
    setEditing(item.id);
    setForm({type:item.type,title:item.title,amount:String(item.amount),category:item.category,date:item.date,notes:item.notes||''});
    setModal(true);
  }
  function saveTransaction(e) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!form.title.trim() || !Number.isFinite(amount) || amount<=0) return;
    if (editing) {
      setData(d=>({...d,transactions:d.transactions.map(x=>x.id===editing?{...x,...form,amount}:x)}));
      setToast('Movimiento actualizado');
    } else {
      setData(d=>({...d,transactions:[{...form,amount,id:crypto.randomUUID?.() || String(Date.now()),createdAt:Date.now()},...d.transactions]}));
      setToast('Movimiento guardado');
    }
    setModal(false);
  }
  function removeTransaction(id) {
    if (!confirm('¿Eliminar este movimiento?')) return;
    setData(d=>({...d,transactions:d.transactions.filter(x=>x.id!==id)}));
    setToast('Movimiento eliminado');
  }
  function exportData() {
    const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='monetra-respaldo.json'; a.click();
    URL.revokeObjectURL(url);
    setToast('Respaldo descargado');
  }
  function importData(e) {
    const file=e.target.files?.[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=()=>{
      try {
        const parsed=JSON.parse(reader.result);
        if(!Array.isArray(parsed.transactions)) throw new Error();
        setData({transactions:parsed.transactions,prefs:{...initial.prefs,...(parsed.prefs||{})}});
        setToast('Respaldo restaurado');
      } catch { setToast('El archivo no es un respaldo válido'); }
      e.target.value='';
    };
    reader.readAsText(file);
  }
  function resetData() {
    if (!confirm('Esto eliminará todos tus movimientos y preferencias guardados en este navegador. ¿Continuar?')) return;
    setData(initial); setToast('Datos locales reiniciados');
  }

  const title = tab==='home'?'Resumen general':tab==='moves'?'Movimientos':'Personalización';
  const displayName = prefs.name.trim() || 'tu espacio';
  function transactionRows(items) {
    if (!items.length) return <div className="empty"><div className="empty-icon">⌁</div><b>Aún no hay movimientos</b><span>Cuando registres ingresos o gastos, aparecerán aquí.</span></div>;
    return items.map(item=><div className="transaction" key={item.id}>
      <div className={`tx-icon ${item.type}`}>{item.type==='income'?'↙':categoryIcon(item.category)}</div>
      <div className="tx-details"><b>{item.title}</b><span>{item.category} · {dateLabel(item.date)}{item.notes?` · ${item.notes}`:''}</span></div>
      <strong className={`tx-amount ${item.type}`}>{item.type==='income'?'+':'−'}{money(item.amount,prefs.currency)}</strong>
      <button className="icon-button" title="Editar" onClick={()=>openEdit(item)}>✎</button>
      <button className="icon-button danger" title="Eliminar" onClick={()=>removeTransaction(item.id)}>×</button>
    </div>);
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">◈</span><span>monetra</span></div>
      <div className="nav-label">TU ESPACIO</div>
      <button className={`nav-item ${tab==='home'?'active':''}`} onClick={()=>setTab('home')}><span>⌂</span>Resumen</button>
      <button className={`nav-item ${tab==='moves'?'active':''}`} onClick={()=>setTab('moves')}><span>⇄</span>Movimientos</button>
      <button className={`nav-item ${tab==='settings'?'active':''}`} onClick={()=>setTab('settings')}><span>⚙</span>Personalización</button>
      <div className="sidebar-bottom"><div className="local-badge"><i></i> Datos guardados en este dispositivo</div><p>MONETRA · FINANZAS PERSONALES</p></div>
    </aside>

    <main className="main">
      <header className="topbar"><div><span className="eyebrow">TU VIDA FINANCIERA</span><strong>{title}</strong></div><div className="top-right"><span className="local-label">● Solo almacenamiento local</span><div className="avatar">{(prefs.name||'M').trim()[0].toUpperCase()}</div></div></header>
      {tab==='home' && <section className="page">
        <div className="page-heading"><div><span className="eyebrow">TU PANORAMA, A TU MANERA</span><h1>Hola{prefs.name.trim()?`, ${prefs.name.trim()}`:''} <span className="wave">✳</span></h1><p>Una mirada clara de tu actividad financiera.</p></div><button className="button primary" onClick={openNew}>＋ Añadir movimiento</button></div>
        <div className="summary-grid">
          <div className="summary-card"><div className="summary-top"><span>Balance neto</span><i className="card-symbol">◉</i></div><strong>{money(balance,prefs.currency)}</strong><small>Ingresos menos gastos</small></div>
          <div className="summary-card"><div className="summary-top"><span>Ingresos registrados</span><i className="card-symbol green">↙</i></div><strong>{money(income,prefs.currency)}</strong><small>{transactions.filter(x=>x.type==='income').length} movimientos</small></div>
          <div className="summary-card"><div className="summary-top"><span>Gastos registrados</span><i className="card-symbol orange">↗</i></div><strong>{money(expenses,prefs.currency)}</strong><small>{transactions.filter(x=>x.type==='expense').length} movimientos</small></div>
        </div>
        {prefs.chart && <div className="panel chart-panel"><div className="panel-heading"><div><h2>Tu actividad</h2><p>Ingresos y gastos · últimos seis meses</p></div><span className="subtle-tag">POR MES</span></div>
          <div className="chart">{months.map((m,i)=><div className="chart-col" key={i}><div className="bars"><div className="bar income" style={{height:`${Math.max(m.income?3:0,m.income/maxBar*100)}%`}} title={`Ingresos: ${money(m.income,prefs.currency)}`}></div><div className="bar expense" style={{height:`${Math.max(m.expense?3:0,m.expense/maxBar*100)}%`}} title={`Gastos: ${money(m.expense,prefs.currency)}`}></div></div><span>{m.label}</span></div>)}</div>
          <div className="legend"><span><i className="legend-dot green"></i>Ingresos</span><span><i className="legend-dot purple"></i>Gastos</span></div>
        </div>}
        {prefs.recent && <div className="panel"><div className="panel-heading"><div><h2>Movimientos recientes</h2><p>Lo último que has registrado</p></div><button className="text-button" onClick={()=>setTab('moves')}>Ver historial →</button></div>{transactionRows([...transactions].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt).slice(0,5))}</div>}
        {!transactions.length && <div className="tip-card"><span>✦</span><div><b>Tu historia financiera empieza aquí.</b><p>Registra tu primer ingreso o gasto para comenzar a ver tu panorama.</p></div><button className="button secondary" onClick={openNew}>Crear movimiento</button></div>}
      </section>}

      {tab==='moves' && <section className="page"><div className="page-heading"><div><span className="eyebrow">TODO EN UN SOLO LUGAR</span><h1>Movimientos</h1><p>Tu historial de ingresos, gastos y compras.</p></div><button className="button primary" onClick={openNew}>＋ Añadir movimiento</button></div>
        <div className="panel"><div className="filters"><input className="search" placeholder="Buscar por nombre, categoría o nota…" value={query} onChange={e=>setQuery(e.target.value)}/><select value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="all">Todos</option><option value="expense">Gastos</option><option value="income">Ingresos</option></select></div>{transactionRows(filtered)}</div>
      </section>}

      {tab==='settings' && <section className="page"><div className="page-heading"><div><span className="eyebrow">TU EXPERIENCIA</span><h1>Hazlo tuyo.</h1><p>Adapta Monetra a tu manera de organizar el dinero.</p></div></div>
        <div className="settings-grid">
          <div className="panel setting-card"><h2>Identidad visual</h2><p>Elige el color que acompañará tu experiencia.</p><div className="swatches">{palettes.map(c=><button key={c} aria-label={`Color ${c}`} className={`swatch ${prefs.accent===c?'selected':''}`} style={{background:c}} onClick={()=>updatePrefs({accent:c})}/>)}</div><label className="setting-row">Color personalizado<input type="color" value={prefs.accent} onChange={e=>updatePrefs({accent:e.target.value})}/></label></div>
          <div className="panel setting-card"><h2>Tu forma de ver el dinero</h2><p>Selecciona la moneda para tus cantidades.</p><label className="setting-row">Moneda<select value={prefs.currency} onChange={e=>updatePrefs({currency:e.target.value})}><option value="USD">USD · Dólar estadounidense</option><option value="EUR">EUR · Euro</option><option value="GBP">GBP · Libra esterlina</option><option value="MXN">MXN · Peso mexicano</option><option value="COP">COP · Peso colombiano</option><option value="PEN">PEN · Sol peruano</option><option value="CLP">CLP · Peso chileno</option></select></label></div>
          <div className="panel setting-card"><h2>Tu dashboard</h2><p>Decide qué información quieres tener a la vista.</p><Toggle label="Gráfico de actividad" checked={prefs.chart} onChange={v=>updatePrefs({chart:v})}/><Toggle label="Movimientos recientes" checked={prefs.recent} onChange={v=>updatePrefs({recent:v})}/><Toggle label="Interfaz compacta" checked={prefs.compact} onChange={v=>updatePrefs({compact:v})}/></div>
          <div className="panel setting-card"><h2>Tu perfil</h2><p>Personaliza el saludo de tu panel.</p><label className="setting-row">Cómo quieres que te llamemos<input className="name-input" maxLength="30" placeholder="Tu nombre" value={prefs.name} onChange={e=>updatePrefs({name:e.target.value})}/></label></div>
          <div className="panel setting-card data-card"><h2>Tus datos</h2><p>Tu información permanece en este navegador. Puedes descargar una copia o restaurarla.</p><div className="data-actions"><button className="button secondary" onClick={exportData}>↓ Exportar respaldo</button><label className="button secondary upload-button">↑ Importar respaldo<input type="file" accept="application/json,.json" onChange={importData} hidden/></label></div><button className="text-button danger-text" onClick={resetData}>Restablecer todos los datos</button></div>
        </div>
      </section>}
      <footer className="footer"><span>MONETRA © {new Date().getFullYear()}</span><span>Hecho para tu manera de vivir.</span></footer>
    </main>

    {modal && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><form className="modal" onSubmit={saveTransaction}>
      <div className="modal-heading"><div><span className="eyebrow">REGISTRO PERSONAL</span><h2>{editing?'Editar movimiento':'Nuevo movimiento'}</h2></div><button type="button" className="close-button" onClick={()=>setModal(false)}>×</button></div>
      <div className="type-switch"><button type="button" className={form.type==='expense'?'chosen':''} onClick={()=>setForm(f=>({...f,type:'expense'}))}>↗ Gasto</button><button type="button" className={form.type==='income'?'chosen':''} onClick={()=>setForm(f=>({...f,type:'income'}))}>↙ Ingreso</button></div>
      <label>Nombre<input required autoFocus maxLength="70" value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="Ej. Compra del supermercado"/></label>
      <label>Importe<input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} placeholder="0.00"/></label>
      <div className="form-two"><label>Categoría<select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Fecha<input required type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))}/></label></div>
      <label>Nota opcional<textarea rows="3" maxLength="180" value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} placeholder="Añade un detalle para tu historial…"/></label>
      <button className="button primary full-button" type="submit">{editing?'Guardar cambios':'Guardar movimiento'}</button>
    </form></div>}
    {toast && <div className="toast">{toast}</div>}
    <nav className="mobile-nav"><button className={tab==='home'?'active':''} onClick={()=>setTab('home')}>⌂<span>Resumen</span></button><button className={tab==='moves'?'active':''} onClick={()=>setTab('moves')}>⇄<span>Movimientos</span></button><button className={tab==='settings'?'active':''} onClick={()=>setTab('settings')}>⚙<span>Ajustes</span></button></nav>
  </div>;
}

function Toggle({label,checked,onChange}) {
  return <div className="setting-row"><span>{label}</span><button type="button" role="switch" aria-checked={checked} className={`toggle ${checked?'on':''}`} onClick={()=>onChange(!checked)}><i/></button></div>;
}
function categoryIcon(category) {
  return ({'Alimentación':'⌑','Transporte':'↗','Hogar':'⌂','Salud':'＋','Entretenimiento':'♫','Compras':'◇','Suscripciones':'⟳','Viajes':'✈','Educación':'▤','Salario':'↙'})[category] || '·';
}

createRoot(document.getElementById('root')).render(<App />);
