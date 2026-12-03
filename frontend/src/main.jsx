import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownUp, ArrowRight, CalendarDays, Check, ChevronDown, CircleHelp, Clock3, Compass, MapPin, Menu, RefreshCw, Search, Ticket, Users, X, Zap } from 'lucide-react';
import './styles.css';

const API = import.meta.env.VITE_API_URL || 'https://campusconnect-1-sdng.onrender.com';
const CATEGORIES = ['All events', 'Hackathon', 'Workshop', 'Music & Arts', 'Intramurals'];
const api = async (path, options = {}) => {
  const response = await fetch(`${API}${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `${response.status} ${response.statusText}`);
  return body;
};
const niceDate = value => { if (!value) return 'Date to be announced'; const d = new Date(value); return Number.isNaN(+d) ? value : d.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
const safeStatus = event => String(event.status || 'OPEN').toUpperCase();
const compact = id => id ? `${id.slice(0, 8)}…${id.slice(-4)}` : 'Choose a user';

function App() {
  const [events, setEvents] = useState([]), [registrations, setRegistrations] = useState([]), [attendees, setAttendees] = useState([]);
  const [role, setRole] = useState(localStorage.getItem('cc-role') || 'Student');
  const [userId, setUserId] = useState(localStorage.getItem('cc-user') || '');
  const [tab, setTab] = useState('discover'), [selected, setSelected] = useState('');
  const [category, setCategory] = useState('All events'), [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(''), [error, setError] = useState(''), [toast, setToast] = useState('');
  const [modal, setModal] = useState(null), [userMenu, setUserMenu] = useState(false);

  const loadEvents = useCallback(async () => { const data = await api('/api/events'); setEvents(Array.isArray(data) ? data : []); return data; }, []);
  const loadRegistrations = useCallback(async id => { if (!id) { setRegistrations([]); return []; } const data = await api(`/api/me/registrations?user_id=${encodeURIComponent(id)}`); setRegistrations(Array.isArray(data) ? data : []); return data; }, []);
  const refresh = useCallback(async (initial = false) => {
    try { if (initial) setLoading(true); setError(''); await Promise.all([loadEvents(), loadRegistrations(userId)]); }
    catch (e) { setError(e.message); }
    finally { if (initial) setLoading(false); }
  }, [loadEvents, loadRegistrations, userId]);
  useEffect(() => { refresh(true); const timer = setInterval(() => refresh(false), 20000); return () => clearInterval(timer); }, [refresh]);
  useEffect(() => { localStorage.setItem('cc-role', role); }, [role]);
  useEffect(() => { if (userId) localStorage.setItem('cc-user', userId); else localStorage.removeItem('cc-user'); loadRegistrations(userId).catch(e => setError(e.message)); }, [userId, loadRegistrations]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3800); return () => clearTimeout(t); }, [toast]);

  const userIds = useMemo(() => [...new Set([...events.map(e => e.organizer_id), ...registrations.map(r => r.user_id)].filter(Boolean))], [events, registrations]);
  const registeredIds = useMemo(() => new Set(registrations.map(r => r.event_id)), [registrations]);
  const attendeeCount = id => events.find(e => e.id === id)?.registration_count;
  const filtered = events.filter(e => (category === 'All events' || (e.category || '').toLowerCase() === category.toLowerCase()) && `${e.title || ''} ${e.description || ''} ${e.category || ''}`.toLowerCase().includes(search.toLowerCase()));
  const myEvents = registrations.map(r => ({ ...r.events, event_id: r.event_id })).filter(e => e && e.id);
  const hosted = events.filter(e => e.organizer_id === userId);

  async function register(event) {
    if (!userId) { setError('Choose or enter your student user ID before registering.'); setUserMenu(true); return; }
    setBusy(event.id); setError('');
    try { await api('/api/registrations', { method: 'POST', body: JSON.stringify({ user_id: userId, event_id: event.id }) }); setToast('You’re registered'); await refresh(false); }
    catch (e) { setError(e.message); }
    finally { setBusy(''); }
  }
  async function openEvent(event) {
    setModal({ event, details: null, loading: true });
    try { const details = await api(`/api/events/${event.id}`); setModal(current => ({ ...current, event, details, loading: false })); }
    catch (e) { setModal(current => ({ ...current, loading: false, error: e.message })); }
  }
  async function showAttendees(event) {
    setSelected(event.id); setAttendees([]); setBusy(`roster-${event.id}`); setError('');
    try { const rows = await api(`/api/events/${event.id}/registrations`); setAttendees(Array.isArray(rows) ? rows : []); }
    catch (e) { setError(e.message); }
    finally { setBusy(''); }
  }
  const switchTab = next => { setTab(next); setError(''); if (next === 'registrations') loadRegistrations(userId).catch(e => setError(e.message)); };

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#" onClick={e => {e.preventDefault(); switchTab('discover')}}><span className="brand-mark"><Zap size={20} fill="currentColor"/></span><span>Quad<span>Pulse</span></span></a>
      <nav className="main-nav"><button className={tab === 'discover' ? 'nav-link active' : 'nav-link'} onClick={() => switchTab('discover')}><Compass size={16}/> Discover</button><button className={tab === 'registrations' ? 'nav-link active' : 'nav-link'} onClick={() => switchTab('registrations')}><Ticket size={16}/> My passes <span className="count-pill">{registrations.length}</span></button><button className={tab === 'organizer' ? 'nav-link active' : 'nav-link'} onClick={() => switchTab('organizer')}><Users size={16}/> Organizer</button></nav>
      <div className="user-actions"><button className="role-switch" onClick={() => setRole(role === 'Student' ? 'Organizer' : 'Student')}><span className="role-dot"/>{role}<ArrowDownUp size={14}/></button><div className="user-picker"><button className="user-button" onClick={() => setUserMenu(!userMenu)}><span className="avatar">{role === 'Student' ? 'S' : 'O'}</span><span className="user-label">{compact(userId)}</span><ChevronDown size={15}/></button>{userMenu && <div className="user-pop"><strong>Active {role.toLowerCase()}</strong><p>Use an existing user UUID from your database.</p><input value={userId} onChange={e => setUserId(e.target.value.trim())} placeholder="Paste user UUID"/><button className="small-action" onClick={() => setUserMenu(false)}>Done</button>{userIds.length > 0 && <><div className="pop-divider"/><small>Known IDs</small>{userIds.map(id => <button key={id} className="id-option" onClick={() => {setUserId(id); setUserMenu(false)}}>{compact(id)} <span>{events.some(e => e.organizer_id === id) ? 'organizer' : 'student'}</span></button>)}</>}</div>}</div><button className="icon-button refresh" title="Refresh" onClick={() => refresh(false)}><RefreshCw size={17}/></button></div>
    </header>
    <main>
      {error && <div className="alert"><CircleHelp size={17}/><span>{error}</span><button onClick={() => setError('')}><X size={16}/></button></div>}
      {tab === 'discover' && <>
        <section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"/> THE CAMPUS, IN MOTION</div><h1>Find your <em>next</em><br/>great campus moment.</h1><p>From late-night build sessions to lawn-side live music, find the people and plans that make campus feel like yours.</p><div className="hero-actions"><button className="primary-button" onClick={() => document.querySelector('#events')?.scrollIntoView({behavior:'smooth'})}>Explore events <ArrowRight size={17}/></button><span className="live-note"><span className="live-dot"/> Live campus calendar</span></div></div><div className="hero-art"><div className="art-circle circle-one"/><div className="art-circle circle-two"/><div className="art-spark spark-a">✳</div><div className="art-spark spark-b">✳</div><div className="art-card"><span className="art-label">ON CAMPUS</span><div className="art-illustration"><div className="sun"/><div className="hill hill-a"/><div className="hill hill-b"/><div className="tent">⌃</div></div><div className="art-card-bottom"><span>Make room<br/>for more.</span><span className="art-arrow">↗</span></div></div><div className="art-sticker">GOOD<br/>THINGS<br/>HAPPEN<br/><b>HERE.</b></div></div></section>
        <section className="events-section" id="events"><div className="section-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> WHAT’S HAPPENING</div><h2>Find your people.</h2></div><div className="event-total"><span>{events.length.toString().padStart(2,'0')}</span> events on the calendar</div></div>
          <div className="toolbar"><div className="filters">{CATEGORIES.map(c => <button key={c} className={category === c ? 'filter-chip selected' : 'filter-chip'} onClick={() => setCategory(c)}>{c}</button>)}</div><label className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search events"/><kbd>⌘ K</kbd></label></div>
          {loading ? <div className="loading"><span className="spinner"/> Finding campus moments…</div> : filtered.length ? <div className="event-grid">{filtered.map((event, i) => <EventCard key={event.id} event={event} index={i} registered={registeredIds.has(event.id)} busy={busy === event.id} onOpen={() => openEvent(event)} onRegister={() => register(event)}/>)}</div> : <div className="empty"><div className="empty-icon"><Compass/></div><h3>No events found</h3><p>Try a different search or category. New campus moments are just around the corner.</p><button className="text-button" onClick={() => {setSearch('');setCategory('All events')}}>Clear filters</button></div>}
        </section></>}
      {tab === 'registrations' && <section className="dashboard"><div className="eyebrow"><span className="eyebrow-line"/> YOUR CAMPUS PASS</div><div className="dashboard-head"><div><h1>My Campus Passes</h1><p>All your upcoming plans, together in one place.</p></div><div className="stat-box"><span>{registrations.length.toString().padStart(2,'0')}</span><small>registered</small></div></div>{!userId ? <EmptyState title="Choose your student ID" text="Open the user menu and enter your existing database user UUID to view registrations."/> : myEvents.length ? <div className="pass-grid">{myEvents.map((event,i) => <EventCard key={event.id} event={event} index={i} registered onOpen={() => openEvent(event)} onRegister={() => {}} compactCard/>)}</div> : <EmptyState title="Your next campus moment is waiting" text="Browse the event calendar and save a place at something good." action={() => switchTab('discover')}/>}</section>}
      {tab === 'organizer' && <section className="dashboard"><div className="eyebrow"><span className="eyebrow-line"/> ORGANIZER STUDIO</div><div className="dashboard-head"><div><h1>Host &amp; Manage Campus Events</h1><p>Check the events attached to your organizer account and see who’s coming.</p></div><div className="stat-box"><span>{hosted.length.toString().padStart(2,'0')}</span><small>your events</small></div></div><div className="organizer-note"><span className="note-icon"><CircleHelp size={18}/></span><p><strong>Event management endpoints aren’t available in the API shown.</strong><br/>The connected service supports event browsing and attendee lists. Creating or changing events needs write endpoints from the backend.</p></div>{!userId ? <EmptyState title="Choose your organizer ID" text="Open the user menu and enter your existing database user UUID to see events hosted by you."/> : hosted.length ? <div className="organizer-layout"><div className="owned-list"><h3>Your hosted events</h3>{hosted.map(e => <button key={e.id} className={selected === e.id ? 'owned-event selected' : 'owned-event'} onClick={() => showAttendees(e)}><span className="owned-icon"><CalendarDays size={17}/></span><span className="owned-copy"><strong>{e.title || 'Untitled event'}</strong><small>{safeStatus(e)} · capacity {e.capacity ?? '—'}</small></span><ArrowRight size={15}/></button>)}</div><div className="roster"><div className="roster-head"><div><div className="eyebrow"><span className="eyebrow-line"/> ATTENDEE ROSTER</div><h3>{hosted.find(e => e.id === selected)?.title || 'Select an event'}</h3></div><span className="roster-count">{selected ? `${attendees.length} registered` : '—'}</span></div>{busy === `roster-${selected}` ? <div className="loading"><span className="spinner"/> Loading attendees…</div> : attendees.length ? attendees.map((row,i) => <div className="attendee-row" key={row.id || i}><span className="attendee-avatar">{(row.user?.email || row.user_id || 'U')[0].toUpperCase()}</span><span><strong>{row.user?.email || 'Student'}</strong><small>{row.user?.role || 'student'} · {compact(row.user_id)}</small></span><span className="attendee-date">{niceDate(row.created_at)}</span></div>) : <div className="roster-empty">{selected ? 'No registrations yet for this event.' : 'Choose a hosted event to load its attendee list.'}</div>}</div></div> : <EmptyState title={userId ? 'No events linked to this organizer' : 'Choose your organizer ID'} text={userId ? 'There are no events with this organizer ID yet.' : 'Enter your existing organizer UUID from the user menu.'}/>}</section>}
    </main>
    <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><Zap size={17} fill="currentColor"/></span><span>Quad<span>Pulse</span></span></a><span>Made for the moments between classes.</span><span className="footer-live"><span className="live-dot"/> Connected to campus API</span></footer>
    {modal && <div className="modal-backdrop" onClick={() => setModal(null)}><section className="event-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setModal(null)}><X/></button><div className="modal-art"><div className="modal-orb"/><span>{(modal.event.category || 'CAMPUS EVENT').toUpperCase()}</span><CalendarDays size={44}/></div><div className="modal-content"><div className="eyebrow"><span className="eyebrow-line"/> EVENT DETAILS</div><h2>{modal.details?.title || modal.event.title || 'Campus event'}</h2><p>{modal.details?.description || modal.event.description || 'A campus gathering, ready to be part of your story.'}</p><div className="detail-line"><CalendarDays size={17}/>{niceDate(modal.details?.starts_at || modal.details?.date || modal.event.starts_at || modal.event.date)}</div><div className="detail-line"><MapPin size={17}/>{modal.details?.location || modal.details?.venue || modal.event.location || modal.event.venue || 'Campus location'}</div><div className="detail-line"><Users size={17}/>{modal.event.capacity == null ? 'Capacity not listed' : `${modal.event.capacity} seats`} · {safeStatus(modal.event)}</div>{modal.error && <div className="modal-error">{modal.error}</div>}{role === 'Student' && <button className="primary-button modal-register" disabled={busy === modal.event.id || registeredIds.has(modal.event.id) || safeStatus(modal.event) !== 'OPEN'} onClick={() => register(modal.event)}>{busy === modal.event.id ? 'Saving…' : registeredIds.has(modal.event.id) ? 'Already registered' : 'Register for this event'} <ArrowRight size={16}/></button>}</div></section></div>}
    {toast && <div className="toast"><span className="toast-check"><Check size={15}/></span>{toast}</div>}
  </div>;
}
function EventCard({event,index,registered,busy,onOpen,onRegister,compactCard=false}) {
  const visual = ['poster-sunrise','poster-night','poster-mint','poster-lilac','poster-coral'][index%5];
  const closed = safeStatus(event) !== 'OPEN';
  return <article className={`event-card ${compactCard ? 'compact-card' : ''}`}><button className={`event-poster ${visual}`} onClick={onOpen} aria-label={`Open ${event.title}`}><span className="poster-kicker">{(event.category || 'CAMPUS').toUpperCase()}</span><div className="poster-art"><span className="poster-shape shape-one"/><span className="poster-shape shape-two"/><span className="poster-symbol">{['✳','◒','✦','◉','✷'][index%5]}</span></div><span className="poster-date">{event.date ? new Date(event.date).toLocaleDateString([], {month:'short',day:'numeric'}) : 'CAMPUS'}</span></button><div className="event-card-body"><div className="event-topline"><span className="category-label">{event.category || 'CAMPUS EVENT'}</span><span className={registered ? 'status-label registered' : closed ? 'status-label closed' : 'status-label open'}><i/>{registered ? 'REGISTERED' : safeStatus(event)}</span></div><button className="event-title" onClick={onOpen}>{event.title || 'Campus event'}</button><p className="event-description">{event.description || 'A chance to meet your people, try something new, and make campus yours.'}</p><div className="event-meta"><span><CalendarDays size={14}/>{niceDate(event.starts_at || event.date)}</span><span><MapPin size={14}/>{event.location || event.venue || 'On campus'}</span></div><div className="event-card-bottom"><span className="capacity"><Users size={15}/>{event.capacity ?? '—'} seats</span>{!compactCard && <button className={registered ? 'registered-button' : 'card-action'} disabled={registered || busy || closed} onClick={onRegister}>{busy ? 'Saving…' : registered ? <><Check size={15}/> Registered</> : closed ? 'Closed' : <>Save my seat <ArrowRight size={15}/></>}</button>}</div></div></article>;
}
function EmptyState({title,text,action}) {return <div className="empty"><div className="empty-icon"><Ticket/></div><h3>{title}</h3><p>{text}</p>{action && <button className="text-button" onClick={action}>Browse events <ArrowRight size={15}/></button>}</div>}

createRoot(document.getElementById('root')).render(<App/>);
