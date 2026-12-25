import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import SettingsModal from './SettingsModal';
import PublicProfileModal from './PublicProfileModal';
import Avatar from './Avatar';
import Overlay from './Overlay';

const NAV = [
  { id: 'home', label: 'Home' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'watched', label: 'Watched' },
  { id: 'lists', label: 'Lists' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'random', label: 'Random' },
  { id: 'import', label: 'Import' }
];

function SearchUserModal({ onClose, onSearch }) {
  const [username, setUsername] = useState('');
  const handleGo = () => {
    if (username.trim()) onSearch(username.trim().replace(/^@/, ''));
  };
  return (
    <Overlay onClose={onClose}>
      <div className="panel-dialog" style={{ padding: 24, maxWidth: 400 }}>
        <h3 style={{ marginBottom: 16, fontSize: 18 }}>Search User</h3>
        <p className="muted" style={{ fontSize: 14, marginBottom: 16 }}>Enter a username to view their public profile.</p>
        <input autoFocus value={username} onChange={e => setUsername(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleGo()}
          placeholder="Username..." aria-label="Username" className="input" style={{ marginBottom: 16 }} />
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button onClick={onClose} className="btn btn-ghost">Cancel</button>
          <button onClick={handleGo} className="btn btn-primary" disabled={!username.trim()}>Search</button>
        </div>
      </div>
    </Overlay>
  );
}

function ProfileDropdown({ user, logout, onOpenSettings, onOpenSearch }) {
  const [open, setOpen] = useState(false);
  const dropRef = useRef();

  useEffect(() => {
    const handler = (e) => { if (!dropRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={dropRef} style={{ position: 'relative' }}>
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 20, padding: '4px 12px 4px 4px',
          cursor: 'pointer', userSelect: 'none',
          transition: 'border-color 0.2s'
        }}
        onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
        onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
      >
        <Avatar user={user} size={28} />
        <span style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500 }}>{user.displayName}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" style={{ marginLeft: 2, opacity: 0.5 }}>
          <path d="M1 3l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
        </svg>
      </div>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', right: 0,
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 10, padding: 8, minWidth: 200,
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)', zIndex: 200
        }}>
          {/* Avatar and Info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 8px 16px', borderBottom: '1px solid var(--border)', marginBottom: 8 }}>
            <Avatar user={user} size={40} />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 14, color: 'var(--text)', fontWeight: 500 }}>{user.displayName}</span>
              <span style={{ fontSize: 12, color: 'var(--text2)' }}>{user.email || user.username}</span>
            </div>
          </div>

          <button onClick={() => { setOpen(false); onOpenSearch(); }} className="menu-item">
            Search User
          </button>

          <button onClick={() => { setOpen(false); onOpenSettings(); }} className="menu-item">
            Settings
          </button>
          
          <button onClick={() => { setOpen(false); logout(); }} className="menu-item">
            Logout
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar({ page: fullPage, setPage }) {
  const page = fullPage.split('/')[0]; // one list still belongs to Lists
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchedUser, setSearchedUser] = useState(null);
  const { user, setUser, logout } = useAuth();

  return (
    <nav style={{
      background: 'rgba(10,10,10,0.92)', backdropFilter: 'blur(12px)',
      borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, zIndex: 100
    }}>
      <div style={{
        maxWidth: 1200, margin: '0 auto', padding: '0 20px',
        display: 'flex', alignItems: 'center', height: 56, gap: 8
      }}>
        <button type="button" onClick={() => { setPage('home'); setOpen(false); }} aria-label="Home" title="Home" className="nav-logo">
          <img src="/nav.svg" alt="kandittundo?" />
        </button>

        <div style={{ display: 'flex', gap: 2, flex: 1 }} className="hide-mobile">
          {NAV.map(n => (
            <button key={n.id} onClick={() => setPage(n.id)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                padding: '0 14px', height: 56, fontSize: 13, fontWeight: 500,
                color: page === n.id ? '#fff' : 'var(--text2)',
                borderBottom: page === n.id ? '2px solid var(--accent)' : '2px solid transparent',
                transition: 'color 0.2s, border-color 0.2s', letterSpacing: '0.01em'
              }}
              onMouseEnter={e => { if (page !== n.id) e.currentTarget.style.color = '#fff'; }}
              onMouseLeave={e => { if (page !== n.id) e.currentTarget.style.color = 'var(--text2)'; }}
            >
              {n.label}
            </button>
          ))}
        </div>

        {user && (
          <div style={{ marginLeft: 'auto', flexShrink: 0 }} className="hide-mobile">
            <ProfileDropdown user={user} logout={logout} onOpenSettings={() => setSettingsOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
          </div>
        )}

        <button onClick={() => setOpen(!open)} id="hamburger" aria-label="Menu" aria-expanded={open}
          style={{ display: 'none', background: 'none', border: 'none', color: 'var(--text)', fontSize: 20, cursor: 'pointer', marginLeft: 'auto' }}>
          {open ? '✕' : '☰'}
        </button>
      </div>

      {open && (
        <div style={{ background: 'rgba(10,10,10,0.97)', borderTop: '1px solid var(--border)', padding: '8px 16px 16px' }}>
          {NAV.map(n => (
            <button key={n.id} onClick={() => { setPage(n.id); setOpen(false); }}
              style={{
                display: 'block', width: '100%', textAlign: 'left', background: 'none',
                border: 'none', padding: '12px 4px', fontSize: 15, cursor: 'pointer',
                color: page === n.id ? 'var(--accent)' : 'var(--text)',
                borderBottom: '1px solid var(--border)'
              }}>
              {n.label}
            </button>
          ))}
          {user && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16 }}>
              <Avatar user={user} size={32} />
              <span style={{ color: 'var(--text)', fontSize: 14, flex: 1 }}>{user.displayName}</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button onClick={() => { setOpen(false); setSearchOpen(true); }} className="btn btn-ghost btn-sm">
                  Search User
                </button>
                <button onClick={() => { setOpen(false); setSettingsOpen(true); }} className="btn btn-ghost btn-sm">
                  Settings
                </button>
                <button onClick={() => { setOpen(false); logout(); }} className="btn btn-ghost btn-sm">
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {settingsOpen && <SettingsModal user={user} setUser={setUser} logout={logout} onClose={() => setSettingsOpen(false)} />}
      {searchOpen && <SearchUserModal onClose={() => setSearchOpen(false)} onSearch={(u) => { setSearchOpen(false); setSearchedUser(u); }} />}
      {searchedUser && <PublicProfileModal username={searchedUser} onClose={() => setSearchedUser(null)} />}

      <style>{`
        @media (max-width: 1020px) {
          #hamburger { display: block !important; }
          .hide-mobile { display: none !important; }
        }
      `}</style>
    </nav>
  );
}
