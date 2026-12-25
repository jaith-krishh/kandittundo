import { usePublicProfile } from '../lib/usePublicProfile';
import Overlay from './Overlay';
import ProfileView from './ProfileView';

export default function PublicProfileModal({ username, onClose }) {
  const { data, error } = usePublicProfile(username);
  return (
    <Overlay onClose={onClose}>
      {!data && !error && <span className="spinner" aria-label="Loading" />}
      {error && (
        <div className="panel-dialog" style={{ padding: 40, textAlign: 'center', maxWidth: 400 }}>
          <h2 style={{ marginBottom: 16 }}>Oops!</h2>
          <p className="muted">{error}</p>
          <button onClick={onClose} className="btn btn-ghost" style={{ marginTop: 24 }}>Close</button>
        </div>
      )}
      {data && (
        <div className="panel-dialog" style={{ maxWidth: 900, maxHeight: '90vh', overflowY: 'auto', padding: 40 }}>
          <button onClick={onClose} className="modal-close" aria-label="Close">×</button>
          <ProfileView data={data} />
        </div>
      )}
    </Overlay>
  );
}
