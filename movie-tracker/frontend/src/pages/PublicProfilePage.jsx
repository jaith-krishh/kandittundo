import { usePublicProfile } from '../lib/usePublicProfile';
import ProfileView from '../components/ProfileView';
import PublicLayout from '../components/PublicLayout';

export default function PublicProfilePage({ username }) {
  const { data, error } = usePublicProfile(username);
  return <PublicLayout error={error} loading={!data}>{data && <ProfileView data={data} />}</PublicLayout>;
}
