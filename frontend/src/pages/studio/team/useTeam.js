import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { useError } from '../../../components/common';
import { changeMemberApi, deleteMemberApi, getTeamApi } from '../../../services/apiCalls';

// The super admin's team: loads everyone once, and change(member, { role?, canGenerate? }) saves one person,
// and remove(member) deletes their account.
// Failures open the error popup; the list stays as it was.
export default function useTeam() {
  const { user } = useApp();
  const showError = useError();
  const [team, setTeam] = useState(null); // { members, untracked } once loaded

  const load = useCallback(
    () => getTeamApi(user.id).then(setTeam).catch((err) => showError(err, { onRetry: () => load() })),
    [user.id, showError],
  );
  useEffect(() => { load(); }, [load]);

  const change = useCallback(async (member, update) => {
    try {
      const { member: saved } = await changeMemberApi(member.id, update, user.id);
      setTeam((t) => ({ ...t, members: t.members.map((m) => (m.id === saved.id ? saved : m)) }));
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  }, [user.id, showError]);

  // Deletes someone's account. Returns true when deleted.
  const remove = useCallback(async (member) => {
    try {
      await deleteMemberApi(member.id, user.id);
      setTeam((t) => ({ ...t, members: t.members.filter((m) => m.id !== member.id) }));
      return true;
    } catch (err) {
      showError(err);
      return false;
    }
  }, [user.id, showError]);

  return { team, change, remove };
}
