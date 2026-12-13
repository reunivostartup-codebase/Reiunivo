import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, useToast } from '../../../components/common';
import StudioHeader from '../../../components/studio/StudioHeader';
import MemberCard from './MemberCard';
import useTeam from './useTeam';

const SHOW = ['all', 'admin', 'user']; // labels in studio.team.show

// Super admin only: make people admins (they sign up first), switch QR generation on or off per admin,
// and see how many QR codes each admin generated, batch by batch.
export default function TeamTab() {
  const { t } = useTranslation();
  const { team, change, remove } = useTeam();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [show, setShow] = useState('all');
  const [removing, setRemoving] = useState(null); // the admin waiting for "Remove admin" confirmation
  const closeRemove = useCallback(() => setRemoving(null), []);
  const [deleting, setDeleting] = useState(null); // the person waiting for "Delete user" confirmation
  const closeDelete = useCallback(() => setDeleting(null), []);
  const confirmDelete = async () => {
    const m = deleting;
    setDeleting(null);
    if (await remove(m)) toast(t('studio.team.deleted', { name: m.name }));
  };

  const members = team?.members ?? [];
  const admins = members.filter((m) => m.role === 'admin');
  const shown = useMemo(() => members.filter((m) => (show === 'all' || m.role === show)
    && `${m.name} ${m.email} ${m.mobile}`.toLowerCase().includes(q.trim().toLowerCase())), [members, show, q]);

  // Save a change and say what happened.
  const update = async (m, upd) => {
    if (!(await change(m, upd))) return;
    if (upd.role) toast(t(upd.role === 'admin' ? 'studio.team.nowAdmin' : 'studio.team.userAgain', { name: m.name }));
    else toast(t(upd.canGenerate ? 'studio.team.canGenerate' : 'studio.team.cannotGenerate', { name: m.name }));
  };

  return (
    <div className="stack">
      <StudioHeader icon="team" tone="lavender" title={t('studio.team.title')}
        sub={t('studio.team.sub')} />

      <div className="stat-row">
        <div className="card stat"><b>{admins.length}</b><span className="muted">{t('studio.team.admins')}</span></div>
        <div className="card stat"><b>{admins.filter((m) => m.canGenerate).length}</b><span className="muted">{t('studio.team.canGenerateStat')}</span></div>
        <div className="card stat"><b>{admins.reduce((n, m) => n + m.generated, 0)}</b><span className="muted">{t('studio.team.generatedStat')}</span></div>
      </div>
      {team?.untracked > 0 && <p className="muted small">{t('studio.team.untracked', { n: team.untracked })}</p>}

      <div className="list-tools">
        <input className="search" type="search" placeholder={t('studio.team.search')} aria-label={t('studio.team.searchLabel')} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="demo" role="group" aria-label={t('studio.team.showLabel')}>
          {SHOW.map((key) => <button key={key} type="button" className="chip" aria-pressed={show === key} onClick={() => setShow(key)}>{t(`studio.team.show.${key}`)}</button>)}
        </div>
      </div>
      <p className="muted small">{t('studio.team.howToAdd')}</p>

      {!team ? <p className="muted center">{t('studio.team.loading')}</p> : (
        <ul className="member-list" aria-label={t('studio.team.people')}>
          {shown.map((m) => <MemberCard key={m.id} member={m} onChange={update} onRemoveAdmin={setRemoving} onDelete={setDeleting} />)}
          {!shown.length && <li className="muted center">{t('studio.team.nobody')}</li>}
        </ul>
      )}

      <Modal open={!!removing} title={removing ? t('studio.team.removeTitle', { name: removing.name }) : ''} onClose={closeRemove}>
        <p className="muted">{t('studio.team.removeBody')}</p>
        <div className="row-btns">
          <Button variant="ghost" onClick={closeRemove}>{t('studio.team.cancel')}</Button>
          <Button variant="danger" onClick={() => { const m = removing; setRemoving(null); update(m, { role: 'user' }); }}>{t('studio.team.removeAdmin')}</Button>
        </div>
      </Modal>

      <Modal open={!!deleting} title={deleting ? t('studio.team.deleteTitle', { name: deleting.name }) : ''} onClose={closeDelete}>
        <p className="muted">{t('studio.team.deleteBody')}</p>
        <div className="row-btns">
          <Button variant="ghost" onClick={closeDelete}>{t('studio.team.cancel')}</Button>
          <Button variant="danger" onClick={confirmDelete}>{t('studio.team.deleteUser')}</Button>
        </div>
      </Modal>
    </div>
  );
}
