import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ArrowLeft, ArrowRight, CalendarDays, Check, ChevronRight, ChevronsLeft, ChevronsRight, Compass, GraduationCap, LayoutDashboard, Menu, Plus, RefreshCw, Search, Ticket, Users, X, Pencil, CircleStop, Trash2, Zap } from 'lucide-react';
import * as api from './api';
import { csvCell, displayName, eventState, isOrganizer, isStudent, seatsLeft } from './domain';

const stitchImages = [
  '/stitch/student_dashboard/images/image_1.png',
  '/stitch/student_dashboard/images/image_2.png',
  '/stitch/student_dashboard/images/image_3.png',
  '/stitch/student_dashboard/images/image_4.png',
];

const empty = { users: [], events: [], registrations: [] };
const date = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
function initialIdentity() { try { return JSON.parse(localStorage.getItem('campusconnect.identity')) || { role: 'student', id: '' }; } catch { return { role: 'student', id: '' }; } }
function Modal({ title, children, onClose, busy }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }} aria-labelledby="dialog-title">
    <div className="dialog-head"><h2 id="dialog-title">{title}</h2><button className="icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={20} /></button></div>{children}
  </dialog>;
}
function Badge({ event, count }) { const state = eventState(event, count); return <span className={`badge ${state.toLowerCase()}`}><i />{state}</span>; }
function Empty({ title, text, children }) { return <div className="empty"><Ticket size={32} /><h3>{title}</h3><p>{text}</p>{children}</div>; }
function Stat({ icon: Icon, label, value, note }) { return <section className="stat"><div><span>{label}</span><Icon size={19} /></div><strong>{String(value).padStart(2, '0')}</strong><small>{note}</small></section>; }

export default function App() {
  const [snapshot, setSnapshot] = useState(empty);
  const [identity, setIdentity] = useState(initialIdentity);
  const [page, setPage] = useState('dashboard');
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All events');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [editor, setEditor] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => { try { return localStorage.getItem('campusconnect.sidebar-collapsed') === 'true'; } catch { return false; } });
  const inFlight = useRef(null);
  const mounted = useRef(true);

  const refresh = useCallback(() => {
    if (inFlight.current) return inFlight.current;
    setRefreshing(true);
    const job = api.loadSnapshot().then((data) => {
      if (mounted.current) { setSnapshot(data); setLoadError(''); setLastUpdated(new Date()); }
      return true;
    }).catch((error) => { if (mounted.current) setLoadError(error.message); return false; }).finally(() => {
      inFlight.current = null;
      if (mounted.current) { setLoading(false); setRefreshing(false); }
    });
    inFlight.current = job;
    return job;
  }, []);

  useEffect(() => {
    mounted.current = true;
    refresh();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 10000);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('focus', onVisible);
    window.addEventListener('online', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    const channel = api.db?.channel('campusconnect-changes').on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, refresh).on('postgres_changes', { event: '*', schema: 'public', table: 'registrations' }, refresh).on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, refresh).subscribe();
    return () => { mounted.current = false; clearInterval(timer); window.removeEventListener('focus', onVisible); window.removeEventListener('online', onVisible); document.removeEventListener('visibilitychange', onVisible); if (channel) api.db.removeChannel(channel); };
  }, [refresh]);

  const organizer = identity.role === 'organizer';
  const eligibleUsers = snapshot.users.filter(organizer ? isOrganizer : isStudent);
  const user = eligibleUsers.find((u) => u.id === identity.id) || eligibleUsers[0];
  useEffect(() => { try { localStorage.setItem('campusconnect.identity', JSON.stringify({ role: identity.role, id: user?.id || '' })); } catch { /* Storage is optional. */ } }, [identity.role, user?.id]);
  const counts = snapshot.registrations.reduce((acc, r) => { acc[r.event_id] = (acc[r.event_id] || 0) + 1; return acc; }, {});
  const myRegs = snapshot.registrations.filter((r) => r.user_id === user?.id);
  const myEvents = snapshot.events.filter((e) => e.organizer_id === user?.id);
  const ownedIds = new Set(myEvents.map((e) => e.id));
  const organizerRegs = snapshot.registrations.filter((r) => ownedIds.has(r.event_id));
  const selected = snapshot.events.find((e) => e.id === selectedId);
  const selectedRegs = snapshot.registrations.filter((r) => r.event_id === selectedId);
  const registered = (event) => myRegs.find((r) => r.event_id === event.id);
  const owned = selected?.organizer_id === user?.id && organizer;
  const activeEvents = snapshot.events.filter((e) => eventState(e, counts[e.id] || 0) === 'Open');
  const roleTitle = organizer ? 'Organizer' : 'Student';
  const pages = organizer ? [['dashboard', 'Dashboard', LayoutDashboard], ['events', 'My Events', CalendarDays], ['attendees', 'Registrations', Users]] : [['dashboard', 'Dashboard', LayoutDashboard], ['events', 'Explore Events', Compass], ['registrations', 'My Registrations', Ticket]];
  const pageTitle = selectedId ? 'Event details' : pages.find(([id]) => id === page)?.[1] || 'Dashboard';
  function navigate(next) { setPage(next); setSelectedId(null); setQuery(''); setFilter('All events'); setMenuOpen(false); }
  function switchIdentity(next) { setIdentity(next); navigate('dashboard'); setNotice(null); }
  async function act(operation, message, close) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setNotice(null);
    try {
      await operation();
      close?.();
      setNotice({ type: 'success', text: message });
      // A poll begun before a mutation may contain stale rows. Always follow it with a new read.
      if (inFlight.current) await inFlight.current;
      await refresh();
    } catch (error) { setNotice({ type: 'error', text: error.message }); await refresh(); }
    finally { busyRef.current = false; setBusy(false); }
  }
  function requestDeregister(event) {
    const reg = registered(event);
    setConfirmation({ title: 'Cancel your registration?', text: `Your place at ${event.title} will be released for another student.`, label: 'Deregister', run: () => api.deregister(reg, user.id), success: 'Registration cancelled. Your seat is available again.' });
  }
  function eventAction(event, action) {
    setConfirmation(action === 'delete' ? { title: 'Delete this event?', text: `${event.title} and all ${counts[event.id] || 0} registrations will be permanently removed.`, label: 'Delete event', run: () => api.deleteEvent(event.id, user.id), success: 'Event and registrations deleted.', after: () => setSelectedId(null) } : { title: 'Close registrations?', text: `Students will no longer be able to register for ${event.title}. Existing registrations will be kept.`, label: 'Close event', run: () => api.closeEvent(event.id, user.id), success: 'Event closed.' });
  }
  function downloadCsv(rows) {
    const header = ['Email', 'User ID', 'Event', 'Registration ID', 'Registered at'];
    const lines = rows.map((r) => [snapshot.users.find((u) => u.id === r.user_id)?.email || '', r.user_id, snapshot.events.find((e) => e.id === r.event_id)?.title || '', r.id, r.created_at]);
    const blob = new Blob(['\uFEFF' + [header, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'campusconnect-registrations.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function StudentAction({ event }) {
    const reg = registered(event); const state = eventState(event, counts[event.id] || 0);
    return reg ? <button className="secondary" disabled={busy || !!loadError} onClick={() => requestDeregister(event)}>Deregister</button> : <button disabled={busy || !user || state !== 'Open' || !!loadError} onClick={() => act(() => api.register(user.id, event.id), 'You’re registered. See you there!')}>{busy ? 'Please wait…' : state === 'Open' ? 'Register now' : state === 'Full' ? 'Event full' : 'Registration closed'}{state === 'Open' && <ArrowRight size={16} />}</button>;
  }
  function EventCard({ event, index }) {
    const count = counts[event.id] || 0; const left = seatsLeft(event, count);
    return <article className="event-card"><button className={`event-art art-${index % 4}`} onClick={() => setSelectedId(event.id)} aria-label={`View ${event.title}`}><img className="event-photo" src={stitchImages[index % stitchImages.length]} alt="" loading={index < 3 ? 'eager' : 'lazy'} /><Badge event={event} count={count} /></button><div className="event-card-body"><div className="eyebrow">CAMPUS EVENT {registered(event) && !organizer && <span className="registered"><Check size={12} /> Registered</span>}</div><button className="title-link" onClick={() => setSelectedId(event.id)}><h3>{event.title}</h3></button><p className="organizer-line">By {snapshot.users.find((u) => u.id === event.organizer_id)?.email || 'Campus organizer'}</p><div className="capacity-line"><span><Users size={15} /> {count} registered</span><span>{left === Infinity ? 'Unlimited seats' : `${left} seats left`}</span></div><div className="capacity-bar"><span style={{ width: event.capacity ? `${Math.min(100, count / event.capacity * 100)}%` : '0%' }} /></div><div className="card-footer">{organizer ? <button className="secondary" onClick={() => setSelectedId(event.id)}>Manage event <ArrowRight size={16} /></button> : <StudentAction event={event} />}<button className="icon-button" title="View event details" aria-label={`Details for ${event.title}`} onClick={() => setSelectedId(event.id)}><ChevronRight size={20} /></button></div></div></article>;
  }
  function RegistrationsTable({ rows, includeEvent = true }) {
    const filtered = rows.filter((r) => `${snapshot.users.find((u) => u.id === r.user_id)?.email || ''} ${r.user_id} ${snapshot.events.find((e) => e.id === r.event_id)?.title || ''}`.toLowerCase().includes(query.toLowerCase()));
    return <section className="panel"><div className="panel-heading"><div><h2>Registered students <span className="count-pill">{rows.length}</span></h2><p>Student details from your campus directory.</p></div><button className="secondary" disabled={!filtered.length} onClick={() => downloadCsv(filtered)}><ArrowDownToLine size={16} /> Export CSV</button></div><div className="table-wrap"><table><thead><tr><th>Student</th>{includeEvent && <th>Event</th>}<th>Registered on</th><th>Status</th></tr></thead><tbody>{filtered.map((r) => { const student = snapshot.users.find((u) => u.id === r.user_id); return <tr key={r.id}><td><div className="person"><span className="avatar">{displayName(student).slice(0, 2).toUpperCase()}</span><div><strong>{student?.email || 'User details unavailable'}</strong><small>{r.user_id}</small></div></div></td>{includeEvent && <td><button className="text-button" onClick={() => setSelectedId(r.event_id)}>{snapshot.events.find((e) => e.id === r.event_id)?.title || 'Event unavailable'}</button></td>}<td>{date(r.created_at)}</td><td><span className="badge open"><Check size={12} /> Registered</span></td></tr>; })}</tbody></table></div>{!filtered.length && <Empty title={query ? 'No matching students' : 'No registrations yet'} text={query ? 'Try a different email or event title.' : 'Students will appear here when they register.'} />}</section>;
  }
  const relevant = organizer ? myEvents : page === 'registrations' ? snapshot.events.filter(registered) : snapshot.events;
  const visible = relevant.filter((e) => e.title.toLowerCase().includes(query.toLowerCase()) && (filter === 'All events' || eventState(e, counts[e.id] || 0) === filter));
  const recentRows = [...organizerRegs].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const trends = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const key = d.toLocaleDateString(); return { label: d.toLocaleDateString(undefined, { weekday: 'short' }), count: organizerRegs.filter((r) => new Date(r.created_at).toLocaleDateString() === key).length }; });

  function toggleSidebar() { setSidebarCollapsed((collapsed) => { const next = !collapsed; try { localStorage.setItem('campusconnect.sidebar-collapsed', String(next)); } catch { /* Storage is optional. */ } return next; }); }

  return <div className={`app-shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}`}>
    <a className="skip-link" href="#main">Skip to content</a>
    {menuOpen && <button className="sidebar-overlay" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <aside className={`sidebar ${menuOpen ? 'visible' : ''}`}><div className="brand-row"><a className="brand" href="#" onClick={(e) => { e.preventDefault(); navigate('dashboard'); }}><span className="brand-icon">C<span>c</span></span><span className="brand-name">CampusConnect</span></a><button className="icon-button sidebar-toggle" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggleSidebar}>{sidebarCollapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}</button></div><div className="workspace-label">YOUR CAMPUS, CONNECTED</div><nav aria-label="Main navigation">{pages.map(([id, label, Icon]) => <button key={id} title={sidebarCollapsed ? label : undefined} className={page === id && !selectedId ? 'active' : ''} onClick={() => navigate(id)}><Icon size={19} /><span className="nav-label">{label}</span>{id === 'registrations' && <span className="nav-count">{myRegs.length}</span>}</button>)}{organizer && <button title={sidebarCollapsed ? 'Create Event' : undefined} onClick={() => setEditor({ title: '', capacity: '' })} disabled={!user || busy || !!loadError}><Plus size={19} /><span className="nav-label">Create Event</span></button>}</nav><div className="sidebar-bottom"><div className="campus-note"><Zap size={21} /><h3>Make campus happen.</h3><p>{organizer ? 'Bring people together. Create something worth showing up for.' : 'Find your people. Learn something new. Make it a memory.'}</p></div><div className="profile"><span className="avatar dark">{displayName(user).slice(0, 2).toUpperCase()}</span><div><strong>{displayName(user)}</strong><small>{roleTitle} workspace</small></div><GraduationCap size={18} /></div></div></aside>
    <div className="workspace"><header className="topbar"><div className="topbar-title"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={22} /></button><span>{roleTitle} workspace</span><ChevronRight size={14} /><strong>{pageTitle}</strong></div><div className="topbar-actions"><span className={`sync-label ${loadError ? 'offline' : ''}`}><i />{loadError ? 'Connection issue' : refreshing ? 'Syncing…' : 'Auto-refresh on'}</span><button className={`icon-button ${refreshing ? 'spinning' : ''}`} aria-label="Refresh data" disabled={refreshing} onClick={refresh}><RefreshCw size={17} /></button></div></header>
    <main id="main"><div className="identity-bar"><div><span className="eyebrow">SWITCH WORKSPACE</span><div className="role-toggle" aria-label="Workspace role">{['student', 'organizer'].map((role) => <button key={role} aria-pressed={identity.role === role} className={identity.role === role ? 'selected' : ''} disabled={busy} onClick={() => switchIdentity({ role, id: '' })}>{role === 'student' ? <GraduationCap size={16} /> : <Users size={16} />}{role === 'student' ? 'Student' : 'Organizer'}</button>)}</div></div><label className="identity-select">Viewing as<select aria-label="Current user" value={user?.id || ''} disabled={loading || busy || !eligibleUsers.length} onChange={(e) => switchIdentity({ role: identity.role, id: e.target.value })}>{!eligibleUsers.length && <option value="">No {identity.role} users available</option>}{eligibleUsers.map((u) => <option value={u.id} key={u.id}>{u.email}</option>)}</select></label></div>
    {loadError && <div className="notice error" role="alert"><div><strong>Couldn’t refresh your campus data.</strong><p>{loadError}</p>{lastUpdated && <small>Showing data last fetched at {lastUpdated.toLocaleTimeString()}. Actions are paused until reconnecting.</small>}</div><button className="secondary" disabled={refreshing} onClick={refresh}>Retry</button></div>}
    {notice && !editor && !confirmation && <div className={`notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}><span>{notice.text}</span><button className="icon-button" aria-label="Dismiss message" onClick={() => setNotice(null)}><X size={18} /></button></div>}
    {loading ? <div className="loading" role="status"><span className="loader" /><h2>Getting your campus ready…</h2><p>The hosted API may take a moment to wake up.</p><div className="skeleton-grid"><div /><div /><div /></div></div> : <>
      {!user && !loadError && <div className="notice error">There are no existing {identity.role} users available. Add a real user to the existing users table to use this workspace.</div>}
      {selectedId ? selected ? <><button className="text-button back" onClick={() => setSelectedId(null)}><ArrowLeft size={16} /> Back to {pageTitle === 'Event details' ? 'events' : pageTitle}</button><div className="detail-layout"><section className="panel event-detail"><div className="detail-art"><img src={stitchImages[snapshot.events.findIndex((e) => e.id === selected.id) % stitchImages.length]} alt="" /><Badge event={selected} count={counts[selected.id] || 0} /></div><div className="detail-body"><span className="eyebrow">CAMPUS EVENT</span><h1>{selected.title}</h1><p>Organized by {snapshot.users.find((u) => u.id === selected.organizer_id)?.email || 'Campus organizer'}</p><div className="detail-facts"><div><Users size={20} /><strong>{counts[selected.id] || 0}</strong><span>Registered students</span></div><div><Ticket size={20} /><strong>{selected.capacity ?? 'Unlimited'}</strong><span>Total capacity</span></div></div><h3>Your campus. Your community.</h3><p>Reserve your place and join fellow students. You can manage or cancel your registration from My Registrations.</p></div></section><aside className="panel booking"><span className="eyebrow">YOUR PLACE ON CAMPUS</span><h2>{seatsLeft(selected, counts[selected.id] || 0) === Infinity ? 'Room for everyone.' : `${seatsLeft(selected, counts[selected.id] || 0)} seats left.`}</h2><p>{eventState(selected, counts[selected.id] || 0) === 'Open' ? 'Be part of what’s happening.' : 'This event is not accepting new registrations.'}</p>{owned ? <div className="booking-actions"><button onClick={() => setEditor(selected)} disabled={busy || !!loadError}><Pencil size={16} /> Edit event</button><button className="secondary" onClick={() => eventAction(selected, 'close')} disabled={busy || !!loadError || selected.status !== 'open'}><CircleStop size={16} /> Close event</button><button className="danger-outline" onClick={() => eventAction(selected, 'delete')} disabled={busy || !!loadError}><Trash2 size={16} /> Delete event</button></div> : !organizer && <>{registered(selected) && <div className="registered-callout"><Check size={18} /> You’re on the list.</div>}<StudentAction event={selected} /></>}<small>Availability updates automatically every 10 seconds.</small></aside></div>{owned && <><div className="toolbar"><label className="search"><Search size={18} /><input placeholder="Search registered students…" value={query} onChange={(e) => setQuery(e.target.value)} /></label></div><RegistrationsTable rows={selectedRegs} includeEvent={false} /></>}</> : <Empty title="This event is no longer available" text="It may have been deleted by its organizer."><button onClick={() => setSelectedId(null)}>Back to events</button></Empty> : <>
        <div className="page-heading"><div><span className="eyebrow">{page === 'dashboard' ? 'A LITTLE CONNECTION GOES A LONG WAY' : 'CAMPUS / COMMUNITY / CONNECTION'}</span><h1>{page === 'dashboard' ? organizer ? 'Organizer Dashboard' : <>Hey, {displayName(user)}<span className="orange">.</span></> : pageTitle}</h1><p>{page === 'dashboard' ? organizer ? 'Big ideas start here. Let’s bring your campus together.' : 'Your next great campus experience starts here.' : page === 'registrations' ? 'Your plans, all in one place. Manage the events you’ve joined.' : page === 'attendees' ? 'Every connection starts with showing up.' : organizer ? 'Create, manage, and make every event count.' : 'Find something that sparks your curiosity.'}</p></div>{organizer && <button onClick={() => setEditor({ title: '', capacity: '' })} disabled={!user || busy || !!loadError}><Plus size={18} /> Create event</button>}</div>
        {page === 'dashboard' && <><div className="stats-grid">{organizer ? <><Stat icon={CalendarDays} label="Total events" value={myEvents.length} note="Created by you" /><Stat icon={Zap} label="Open events" value={myEvents.filter((e) => e.status === 'open').length} note="Currently open for your campus" /><Stat icon={Users} label="Total registrations" value={organizerRegs.length} note="Across all your events" /></> : <><Stat icon={Compass} label="Explore events" value={activeEvents.length} note="Open events with available places" /><Stat icon={Ticket} label="My registrations" value={myRegs.length} note="Your campus connections" /><Stat icon={CalendarDays} label="Campus events" value={snapshot.events.length} note="Discover what’s happening" /></>}</div>{!organizer ? <section className="hero"><img className="hero-photo" src={stitchImages[0]} alt="Students enjoying a sunny campus festival" /><div className="hero-content"><span className="hero-label"><Zap size={14} /> YOUR CAMPUS IS CALLING</span><h2>Show up.<br />Find your <em>people.</em></h2><p>New ideas. Shared experiences. Real connections.<br />There’s a place for you here.</p><button onClick={() => navigate('events')}>Explore events <ArrowRight size={17} /></button></div></section> : <div className="analytics-grid"><section className="panel"><div className="panel-heading"><div><h2>Registration activity</h2><p>Student sign-ups over the last 7 days</p></div><span className="badge">This week</span></div><div className="chart" role="img" aria-label={trends.map((t) => `${t.label}: ${t.count} registrations`).join(', ')}>{trends.map((t, i) => <div className="chart-column" key={i}><span>{t.count}</span><div className={i === 6 ? 'today' : ''} style={{ height: `${Math.max(3, t.count / Math.max(1, ...trends.map((x) => x.count)) * 110)}px` }} /><small>{t.label}</small></div>)}</div></section><section className="panel quick-panel"><span className="eyebrow">MAKE SOMETHING HAPPEN</span><h2>Your next event<br />starts with an idea.</h2><p>Build a new experience for your campus community.</p><button className="secondary" onClick={() => setEditor({ title: '', capacity: '' })} disabled={!user || busy || !!loadError}><Plus size={16} /> Create an event</button></section></div>}</>}
        {page === 'attendees' ? <><div className="toolbar"><label className="search"><Search size={18} /><input aria-label="Search registrations" placeholder="Search students or events…" value={query} onChange={(e) => setQuery(e.target.value)} /></label></div><RegistrationsTable rows={recentRows} /></> : <><div className="section-heading"><h2>{page === 'dashboard' ? organizer ? 'My events' : 'Discover on campus' : page === 'registrations' ? 'Your registrations' : 'All events'} <span className="count-pill">{relevant.length}</span></h2>{page === 'dashboard' && <button className="text-button" onClick={() => navigate('events')}>View all events <ArrowRight size={16} /></button>}</div><div className="toolbar"><div className="filter-tabs" aria-label="Filter event status">{['All events', 'Open', 'Full', 'Closed'].map((f) => <button key={f} aria-pressed={filter === f} className={filter === f ? 'selected' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div><label className="search"><Search size={18} /><input aria-label="Search events" placeholder="Search events…" value={query} onChange={(e) => setQuery(e.target.value)} /></label></div>{visible.length ? <div className="events-grid">{(page === 'dashboard' ? visible.slice(0, 6) : visible).map((e, i) => <EventCard key={e.id} event={e} index={i} />)}</div> : <Empty title={query || filter !== 'All events' ? 'No matching events' : page === 'registrations' ? 'Your next experience is waiting' : 'No events yet'} text={query || filter !== 'All events' ? 'Try another search or status filter.' : page === 'registrations' ? 'Explore campus events and reserve your first place.' : organizer ? 'Create an event to bring your community together.' : 'New campus events will appear here.'}>{page === 'registrations' && <button onClick={() => navigate('events')}>Explore events <ArrowRight size={16} /></button>}</Empty>}</>}
        {organizer && page === 'dashboard' && <div className="recent-section"><RegistrationsTable rows={recentRows.slice(0, 5)} /></div>}
      </>}
    </>}
    <footer><span>CampusConnect <span className="orange">/</span> A campus full of possibilities.</span><span>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Connecting to your campus…'}</span></footer></main></div>
    {editor && <Modal title={editor.id ? 'Edit event' : 'Create an event'} busy={busy} onClose={() => { setEditor(null); setNotice(null); }}><form onSubmit={(e) => { e.preventDefault(); act(() => api.saveEvent(editor, user.id, editor.id, counts[editor.id] || 0), editor.id ? 'Event updated.' : 'Your event is live.', () => setEditor(null)); }}><p className="form-intro">A great campus experience starts here.</p>{notice?.type === 'error' && <div className="notice error" role="alert">{notice.text}</div>}<label>Event title<input autoFocus required maxLength={200} value={editor.title} disabled={busy} placeholder="Give your event a name" onChange={(e) => setEditor({ ...editor, title: e.target.value })} /></label><label>Seat capacity <span className="optional">(optional)</span><input type="number" min={Math.max(1, counts[editor.id] || 0)} max={2147483647} step="1" value={editor.capacity ?? ''} disabled={busy} placeholder="Unlimited" onChange={(e) => setEditor({ ...editor, capacity: e.target.value })} /></label><p className="field-help">Leave blank for unlimited seats. {editor.id ? `${counts[editor.id] || 0} students are currently registered.` : 'The event will be published with registration open.'}</p><div className="form-organizer"><Users size={18} /><div><small>ORGANIZED BY</small><strong>{user?.email}</strong></div></div><div className="dialog-actions"><button type="button" className="secondary" disabled={busy} onClick={() => { setEditor(null); setNotice(null); }}>Cancel</button><button disabled={busy || !!loadError}>{busy ? 'Saving…' : editor.id ? 'Save changes' : 'Publish event'}<ArrowRight size={16} /></button></div></form></Modal>}
    {confirmation && <Modal title={confirmation.title} busy={busy} onClose={() => { setConfirmation(null); setNotice(null); }}><p className="confirm-text">{confirmation.text}</p>{notice?.type === 'error' && <div className="notice error" role="alert">{notice.text}</div>}<div className="dialog-actions"><button className="secondary" disabled={busy} onClick={() => { setConfirmation(null); setNotice(null); }}>Keep it</button><button className="danger" disabled={busy || !!loadError} onClick={() => act(confirmation.run, confirmation.success, () => { confirmation.after?.(); setConfirmation(null); })}>{busy ? 'Please wait…' : confirmation.label}</button></div></Modal>}
  </div>;
}
