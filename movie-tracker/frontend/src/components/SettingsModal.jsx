import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { updateProfile, deleteAccount, errorMessage } from '../api';
import { resizeImage } from '../lib/resizeImage';
import { COUNTRIES } from '../lib/constants';
import Avatar from './Avatar';
import ContactLinks from './ContactLinks';

export default function SettingsModal({ user, setUser, logout, onClose }) {
  const [tab, setTab] = useState('settings');
  
  const [editName, setEditName] = useState(user.displayName);
  const [savingName, setSavingName] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [isPrivate, setIsPrivate] = useState(user.isPrivate || false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [savingCountry, setSavingCountry] = useState(false);
  const [copySuccess, setCopySuccess] = useState('');
  const [error, setError] = useState('');
  
  const fileRef = useRef();

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    setError('');
    setSavingAvatar(true);
    try {
      const avatar = await resizeImage(file);
      const updated = await updateProfile({ avatar });
      setUser(prev => ({ ...prev, avatar: updated.avatar }));
    } catch (err) {
      setError(err.response ? errorMessage(err) : err.message);
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSaveName = async () => {
    if (!editName.trim() || editName.trim() === user.displayName) return;
    setError('');
    setSavingName(true);
    try {
      const updated = await updateProfile({ displayName: editName.trim() });
      setUser(prev => ({ ...prev, displayName: updated.displayName }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  const handleCountry = async (e) => {
    setError('');
    setSavingCountry(true);
    try {
      const updated = await updateProfile({ country: e.target.value });
      setUser(prev => ({ ...prev, country: updated.country }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingCountry(false);
    }
  };

  const handleTogglePrivacy = async () => {
    setError('');
    setSavingPrivacy(true);
    try {
      const updated = await updateProfile({ isPrivate: !isPrivate });
      setIsPrivate(updated.isPrivate);
      setUser(prev => ({ ...prev, isPrivate: updated.isPrivate }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(user.username);
      setCopySuccess('Copied!');
    } catch {
      setCopySuccess('Copy failed');
    }
    setTimeout(() => setCopySuccess(''), 2000);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'DELETE ACCOUNT') return;
    setDeleting(true);
    try {
      await deleteAccount();
      logout();
    } catch (err) {
      setError(errorMessage(err, 'Could not delete your account. Please try again.'));
      setDeleting(false);
    }
  };

  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9000,
      background: 'rgba(0,0,0,0.85)',
      backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24
    }} onClick={onClose}>
      
      <style>{`
        .settings-container { flex-direction: row; }
        .settings-sidebar { width: 220px; border-right: 1px solid var(--border); padding: 32px 0; }
        .settings-content { padding: 40px; }
        @media (max-width: 768px) {
          .settings-container { flex-direction: column !important; }
          .settings-sidebar { width: 100% !important; border-right: none !important; border-bottom: 1px solid var(--border) !important; padding: 16px 0 !important; }
          .settings-content { padding: 20px !important; }
        }
      `}</style>

      <div className="settings-container" style={{
        background: 'var(--bg)', border: '1px solid var(--border)',
        borderRadius: 16, width: '100%', maxWidth: 800, height: '600px', maxHeight: '90vh',
        display: 'flex', overflow: 'hidden',
        boxShadow: '0 24px 60px rgba(0,0,0,0.8)',
        position: 'relative'
      }} onClick={e => e.stopPropagation()}>
        
        {/* Sidebar */}
        <div className="settings-sidebar" style={{
          background: 'var(--bg2)',
          display: 'flex', flexDirection: 'column', flexShrink: 0
        }}>
          <div style={{ padding: '0 20px', marginBottom: 32, fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>
            Settings
          </div>
          
          <button onClick={() => setTab('settings')} style={{
            background: tab === 'settings' ? 'var(--bg3)' : 'none',
            border: 'none', borderLeft: `4px solid ${tab === 'settings' ? 'var(--accent)' : 'transparent'}`,
            color: tab === 'settings' ? 'var(--text)' : 'var(--text2)',
            padding: '14px 20px', textAlign: 'left', fontSize: 15, fontWeight: tab === 'settings' ? 600 : 500,
            cursor: 'pointer', transition: 'all 0.2s'
          }}>
            Account
          </button>
          
          <button onClick={() => setTab('contact')} style={{
            background: tab === 'contact' ? 'var(--bg3)' : 'none',
            border: 'none', borderLeft: `4px solid ${tab === 'contact' ? 'var(--accent)' : 'transparent'}`,
            color: tab === 'contact' ? 'var(--text)' : 'var(--text2)',
            padding: '14px 20px', textAlign: 'left', fontSize: 15, fontWeight: tab === 'contact' ? 600 : 500,
            cursor: 'pointer', transition: 'all 0.2s'
          }}>
            Contact Us
          </button>

          <div style={{ flex: 1 }} />
          
          <div style={{ padding: '0 20px' }}>
            <button onClick={onClose} style={{
              width: '100%', padding: '12px', borderRadius: 8, background: 'var(--bg3)',
              border: '1px solid var(--border)', color: 'var(--text)', fontSize: 14, fontWeight: 600,
              cursor: 'pointer', transition: 'background 0.2s'
            }} onMouseEnter={e => e.currentTarget.style.background = 'var(--border)'}
               onMouseLeave={e => e.currentTarget.style.background = 'var(--bg3)'}>
              Close Menu
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="settings-content" style={{ flex: 1, overflowY: 'auto' }}>
          {tab === 'settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 40, maxWidth: 500 }}>
              {error && (
                <div style={{ background: 'rgba(229,9,20,0.08)', border: '1px solid rgba(229,9,20,0.3)',
                  borderRadius: 8, padding: '10px 14px', color: 'var(--accent)', fontSize: 14, marginBottom: -24 }}>
                  {error}
                </div>
              )}

              {/* Profile Photo */}
              <div>
                <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--text)', marginBottom: 16 }}>Profile Picture</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                  <div style={{
                      width: 80, height: 80, borderRadius: '50%',
                      overflow: 'hidden', border: '1px solid var(--border)',
                      background: 'var(--accent)', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', fontSize: 28, fontWeight: 700, color: '#fff',
                      position: 'relative', flexShrink: 0
                    }}>
                    <Avatar user={user} size={78} />
                    {savingAvatar && (
                      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: 12, color: '#fff' }}>...</span>
                      </div>
                    )}
                  </div>
                  <div>
                    <button onClick={() => fileRef.current.click()} className="btn btn-ghost" disabled={savingAvatar} style={{ color: 'var(--text)' }}>
                      Change Photo
                    </button>
                    <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
                  </div>
                </div>
              </div>

              <div style={{ height: 1, background: 'var(--border)' }} />

              {/* Display Name */}
              <div>
                <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--text)', marginBottom: 16 }}>Display Name</div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <input
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    maxLength={40}
                    style={{
                      flex: 1, background: 'var(--bg)',
                      border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)',
                      padding: '12px 16px', fontSize: 15, outline: 'none'
                    }}
                  />
                  <button onClick={handleSaveName} disabled={savingName || editName.trim() === user.displayName} className="btn btn-primary" style={{ padding: '0 24px', borderRadius: 8 }}>
                    {savingName ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>

              <div style={{ height: 1, background: 'var(--border)' }} />

              {/* Country */}
              <label>
                <span style={{ display: 'block', fontSize: 18, fontWeight: 600, color: 'var(--text)', marginBottom: 6 }}>Your Country</span>
                <span style={{ display: 'block', fontSize: 13, color: 'var(--text2)', marginBottom: 12 }}>"Where to watch" shows the streaming services available there.</span>
                <select className="input" value={user.country} onChange={handleCountry} disabled={savingCountry}>
                  {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </label>

              <div style={{ height: 1, background: 'var(--border)' }} />

              {/* User ID & Privacy */}
              <div>
                <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--text)', marginBottom: 16 }}>Privacy & Sharing</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  
                  {/* Copy User ID */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg2)', padding: '16px', borderRadius: 12, border: '1px solid var(--border)' }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>Your Username</div>
                      <div style={{ fontSize: 13, color: 'var(--text2)' }}>@{user.username} — share it so others can find your profile.</div>
                    </div>
                    <button onClick={handleCopyId} className="btn btn-ghost" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 90, justifyContent: 'center' }}>
                      {copySuccess ? copySuccess : 'Copy'}
                    </button>
                  </div>

                  {/* Private Profile Toggle */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg2)', padding: '16px', borderRadius: 12, border: '1px solid var(--border)' }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>Private Profile</div>
                      <div style={{ fontSize: 13, color: 'var(--text2)' }}>When enabled, others only see your username — not your name, photo, stats or ratings.</div>
                    </div>
                    <button onClick={handleTogglePrivacy} disabled={savingPrivacy} role="switch" aria-checked={isPrivate} aria-label="Private profile"
                      style={{
                        flexShrink: 0, width: 44, height: 24, borderRadius: 12, border: 'none',
                        background: isPrivate ? 'var(--green)' : 'var(--bg3)',
                        position: 'relative', cursor: 'pointer', transition: 'background 0.3s'
                      }}>
                      <div style={{
                        width: 20, height: 20, borderRadius: '50%', background: '#fff',
                        position: 'absolute', top: 2, left: isPrivate ? 22 : 2,
                        transition: 'left 0.3s'
                      }} />
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ height: 1, background: 'var(--border)' }} />

              {/* Danger Zone */}
              <div>
                <div style={{ fontSize: 18, fontWeight: 600, color: '#e50914', marginBottom: 16 }}>Danger Zone</div>
                <div style={{ background: 'rgba(229,9,20,0.08)', border: '1px solid rgba(229,9,20,0.3)', borderRadius: 12, padding: 24 }}>
                  <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>DELETE ACCOUNT</div>
                  <p style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 20, lineHeight: 1.5 }}>
                    Once you delete your account, there is no going back. All your tracked movies, ratings, and profile data will be permanently removed.
                  </p>
                  <p style={{ fontSize: 14, color: 'var(--text)', marginBottom: 12 }}>
                    Type <strong>DELETE ACCOUNT</strong> to confirm.
                  </p>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <input
                      value={deleteConfirm}
                      onChange={e => setDeleteConfirm(e.target.value)}
                      placeholder="DELETE ACCOUNT"
                      style={{
                        flex: 1, background: 'var(--bg)',
                        border: '1px solid rgba(229,9,20,0.4)', borderRadius: 8, color: 'var(--text)',
                        padding: '12px 16px', fontSize: 14, outline: 'none'
                      }}
                    />
                    <button
                      onClick={handleDeleteAccount}
                      disabled={deleteConfirm !== 'DELETE ACCOUNT' || deleting}
                      style={{
                        background: '#e50914', color: '#fff', border: 'none', borderRadius: 8,
                        padding: '0 24px', fontSize: 14, fontWeight: 700,
                        cursor: deleteConfirm === 'DELETE ACCOUNT' ? 'pointer' : 'not-allowed',
                        opacity: deleteConfirm === 'DELETE ACCOUNT' ? 1 : 0.5
                      }}
                    >
                      {deleting ? 'DELETING...' : 'DELETE ACCOUNT'}
                    </button>
                  </div>
                </div>
              </div>

            </div>
          )}

          {tab === 'contact' && (
            <div style={{ maxWidth: 500 }}>
              <h2 style={{ marginBottom: 32, fontSize: 24, fontWeight: 700, color: 'var(--text)' }}>Contact Us</h2>
              <ContactLinks />
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
