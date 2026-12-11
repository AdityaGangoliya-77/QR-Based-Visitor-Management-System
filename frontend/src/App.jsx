import React, { useEffect, useRef, useState } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";
import { Users, UserCheck, UserRoundCheck, CalendarDays, Search, QrCode, UserPlus, RefreshCw, LogOut, ShieldCheck } from "lucide-react";

const API = "http://localhost:5000/api";
const emptyForm = { name: "", phone: "", email: "", organization: "", purpose: "", person_to_meet: "" };

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

function Scanner({ onScan, onClose }) {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const scanner = new Html5QrcodeScanner("qr-reader", { fps: 10, qrbox: { width: 230, height: 230 }, rememberLastUsedCamera: true }, false);
    scanner.render((decodedText) => {
      scanner.clear().catch(() => {});
      onScan(decodedText.trim());
    }, () => {});
    return () => { scanner.clear().catch(() => {}); };
  }, [onScan]);
  return <div className="modal-backdrop"><div className="modal"><div className="modal-head"><h3>Scan visitor QR code</h3><button className="icon-btn" onClick={onClose}>×</button></div><p className="muted">Allow camera access and place the visitor QR code inside the frame.</p><div id="qr-reader"></div><button className="btn secondary full" onClick={onClose}>Close scanner</button></div></div>;
}

export default function App() {
  const [form, setForm] = useState(emptyForm);
  const [visitors, setVisitors] = useState([]);
  const [stats, setStats] = useState({ total: 0, inside: 0, checked_out: 0, today: 0 });
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [qrVisitor, setQrVisitor] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const [list, summary] = await Promise.all([api(`/visitors?search=${encodeURIComponent(search)}`), api("/stats")]);
      setVisitors(list); setStats(summary);
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { refresh(); }, [search]);

  function notify(text) { setMessage(text); setError(""); window.setTimeout(() => setMessage(""), 3500); }
  function fail(e) { setError(e.message); setMessage(""); }

  async function register(e) {
    e.preventDefault(); setBusy(true);
    try {
      const result = await api("/visitors", { method: "POST", body: JSON.stringify(form) });
      setQrVisitor(result); setForm(emptyForm); setActiveTab("register"); notify("Visitor registered successfully.");
      await refresh();
    } catch (e) { fail(e); } finally { setBusy(false); }
  }

  async function doAction(token, action) {
    try {
      const result = await api(`/visitors/${token}/${action}`, { method: "POST", body: "{}" });
      notify(result.message); setQrVisitor(null); await refresh();
    } catch (e) { fail(e); }
  }

  const handleScan = React.useCallback(async (token) => {
    setScannerOpen(false);
    try {
      const visitor = await api(`/visitors/${encodeURIComponent(token)}`);
      setQrVisitor(visitor); setActiveTab("visitors");
      notify(`QR verified: ${visitor.name}`);
    } catch (e) { fail(e); }
  }, []);

  const statusClass = (status) => status === "checked_in" ? "green" : status === "checked_out" ? "gray" : "blue";
  const statusLabel = (status) => status.replace("_", " ");

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><ShieldCheck size={22}/></div><div><b>VisitDesk</b><small>OFFICE MANAGEMENT</small></div></div>
      <div className="nav-label">WORKSPACE</div>
      <button className={`nav-item ${activeTab === "dashboard" ? "active" : ""}`} onClick={() => setActiveTab("dashboard")}><Users size={18}/> Dashboard</button>
      <button className={`nav-item ${activeTab === "register" ? "active" : ""}`} onClick={() => setActiveTab("register")}><UserPlus size={18}/> Register visitor</button>
      <button className={`nav-item ${activeTab === "visitors" ? "active" : ""}`} onClick={() => setActiveTab("visitors")}><UserCheck size={18}/> Visitor records</button>
      <div className="sidebar-bottom"><div className="security-card"><ShieldCheck size={19}/><b>Security desk</b><p>Visitor entry and exit management system.</p></div><small>QR VISITOR MANAGEMENT · v1.0</small></div>
    </aside>

    <main className="main">
      <header className="topbar"><div><span className="eyebrow">OFFICE OPERATIONS</span><h1>{activeTab === "dashboard" ? "Dashboard" : activeTab === "register" ? "Visitor registration" : "Visitor records"}</h1></div><div className="top-actions"><span className="live-dot"></span><span className="muted">System online</span><button className="btn scan-btn" onClick={() => setScannerOpen(true)}><QrCode size={17}/> Scan QR</button></div></header>
      {(message || error) && <div className={`alert ${error ? "alert-error" : "alert-success"}`}>{error || message}<button onClick={() => {setError("");setMessage("");}}>×</button></div>}

      {activeTab === "dashboard" && <>
        <section className="welcome"><div><span className="eyebrow light">VISITOR OVERVIEW</span><h2>Welcome to VisitDesk</h2><p>Manage office visitors, verify QR passes, and monitor check-ins in one place.</p></div><div className="welcome-mark"><QrCode size={74}/></div></section>
        <section className="stat-grid">
          <Stat icon={<Users/>} label="Total visitors" value={stats.total} tone="purple"/>
          <Stat icon={<UserRoundCheck/>} label="Currently inside" value={stats.inside} tone="green"/>
          <Stat icon={<LogOut/>} label="Checked out" value={stats.checked_out} tone="orange"/>
          <Stat icon={<CalendarDays/>} label="Registered today" value={stats.today} tone="blue"/>
        </section>
        <div className="section-head"><div><h2>Recent visitors</h2><p>Latest visitor registration activity</p></div><button className="text-btn" onClick={() => setActiveTab("visitors")}>View all visitors →</button></div>
        <VisitorTable visitors={visitors.slice(0, 6)} onSelect={setQrVisitor}/>
        <div className="quick-actions"><div><div className="quick-icon"><UserPlus/></div><div><b>New visitor?</b><p>Create a visitor profile and generate a QR pass.</p></div><button className="btn secondary" onClick={() => setActiveTab("register")}>Register visitor</button></div><div><div className="quick-icon scan"><QrCode/></div><div><b>Visitor at reception?</b><p>Scan their QR code to verify and check them in.</p></div><button className="btn secondary" onClick={() => setScannerOpen(true)}>Open scanner</button></div></div>
      </>}

      {activeTab === "register" && <div className="content-grid">
        <section className="panel"><div className="panel-title"><div><h2>Register a visitor</h2><p>Enter visitor details to generate a unique QR pass.</p></div><UserPlus/></div>
          <form onSubmit={register} className="form-grid">
            <Field label="Full name *"><input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Rahul Sharma"/></Field>
            <Field label="Mobile number *"><input required type="tel" pattern="[0-9+() -]{7,18}" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="e.g. 9876543210"/></Field>
            <Field label="Email address"><input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="visitor@example.com"/></Field>
            <Field label="Organization"><input value={form.organization} onChange={e=>setForm({...form,organization:e.target.value})} placeholder="Company / organization"/></Field>
            <Field label="Purpose of visit *"><select required value={form.purpose} onChange={e=>setForm({...form,purpose:e.target.value})}><option value="">Select purpose</option><option>Business meeting</option><option>Interview</option><option>Delivery</option><option>Personal meeting</option><option>Official work</option><option>Other</option></select></Field>
            <Field label="Person to meet"><input value={form.person_to_meet} onChange={e=>setForm({...form,person_to_meet:e.target.value})} placeholder="Employee / department name"/></Field>
            <div className="form-foot"><span className="muted">* Required fields</span><button className="btn primary" disabled={busy}>{busy ? "Registering..." : "Generate QR pass"} <QrCode size={17}/></button></div>
          </form>
        </section>
        <section className="panel qr-info"><div className="qr-info-icon"><QrCode size={34}/></div><h3>Digital visitor pass</h3><p>After registration, a unique QR code is generated. Security can scan it to verify the visitor and record their entry.</p><ul><li>Unique QR token for every visit</li><li>Quick check-in at reception</li><li>Check-out tracking</li><li>Visitor history in dashboard</li></ul></section>
      </div>}

      {activeTab === "visitors" && <section className="panel records-panel"><div className="section-head inside"><div><h2>All visitor records</h2><p>Search and manage registered visitors.</p></div><button className="btn secondary" onClick={refresh}><RefreshCw size={16}/> Refresh</button></div><div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name, phone, organization or ID..."/></div><VisitorTable visitors={visitors} onSelect={setQrVisitor}/></section>}
    </main>

    {scannerOpen && <Scanner onScan={handleScan} onClose={() => setScannerOpen(false)}/>}
    {qrVisitor && <div className="modal-backdrop"><div className="modal visitor-modal"><div className="modal-head"><h3>Visitor details</h3><button className="icon-btn" onClick={()=>setQrVisitor(null)}>×</button></div>
      {qrVisitor.qr_code && <img className="generated-qr" src={qrVisitor.qr_code} alt="Visitor QR code"/>}
      <h2 className="visitor-name">{qrVisitor.name}</h2><span className={`status ${statusClass(qrVisitor.status)}`}>{statusLabel(qrVisitor.status)}</span>
      <div className="detail-list"><Detail label="Mobile" value={qrVisitor.phone}/><Detail label="Email" value={qrVisitor.email || "—"}/><Detail label="Organization" value={qrVisitor.organization || "—"}/><Detail label="Purpose" value={qrVisitor.purpose}/><Detail label="Person to meet" value={qrVisitor.person_to_meet || "—"}/><Detail label="Visitor ID" value={qrVisitor.token?.slice(0,8).toUpperCase()}/><Detail label="Check-in" value={qrVisitor.checkin_at || "Not checked in"}/><Detail label="Check-out" value={qrVisitor.checkout_at || "Not checked out"}/></div>
      <div className="modal-actions">{qrVisitor.status === "registered" && <button className="btn primary full" onClick={()=>doAction(qrVisitor.token,"checkin")}>Confirm check-in</button>}{qrVisitor.status === "checked_in" && <button className="btn primary full" onClick={()=>doAction(qrVisitor.token,"checkout")}>Confirm check-out</button>}{qrVisitor.status === "checked_out" && <p className="muted">This visit is completed. Register again for a new visit.</p>}<button className="btn secondary full" onClick={()=>setQrVisitor(null)}>Close</button></div>
    </div></div>}
  </div>;
}

function Stat({icon,label,value,tone}) { return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div><span>{label}</span><strong>{value}</strong></div></div>; }
function Field({label,children}) { return <label className="field"><span>{label}</span>{children}</label>; }
function Detail({label,value}) { return <div className="detail-row"><span>{label}</span><b>{value}</b></div>; }
function VisitorTable({visitors,onSelect}) {
  if (!visitors.length) return <div className="empty"><Users size={30}/><b>No visitors found</b><span>Visitor registrations will appear here.</span></div>;
  return <div className="table-wrap"><table><thead><tr><th>VISITOR</th><th>PURPOSE</th><th>DATE</th><th>STATUS</th><th></th></tr></thead><tbody>{visitors.map(v=><tr key={v.id} onClick={()=>onSelect(v)}><td><div className="person-cell"><div className="avatar">{v.name?.charAt(0)?.toUpperCase()}</div><div><b>{v.name}</b><small>{v.phone}</small></div></div></td><td>{v.purpose}</td><td>{v.created_at?.slice(0,10)}</td><td><span className={`status ${v.status==="checked_in"?"green":v.status==="checked_out"?"gray":"blue"}`}>{v.status?.replace("_"," ")}</span></td><td><button className="view-btn" onClick={e=>{e.stopPropagation();onSelect(v)}}>View</button></td></tr>)}</tbody></table></div>;
}
