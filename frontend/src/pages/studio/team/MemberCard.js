import { Trans, useTranslation } from 'react-i18next';

// One person on the Team page: who they are, their role, what they generated, and what the super admin can change.
export default function MemberCard({ member: m, onChange, onRemoveAdmin, onDelete }) {
  const { t } = useTranslation();
  const admin = m.isAdmin === true;
  return (
    <li className="card member">
      <div className="member-who">
        <b>{m.name}</b>
        <span className={`badge ${m.superAdmin ? 'badge--super' : admin ? 'badge--admin' : ''}`}>{t(`studio.team.roles.${m.superAdmin ? 'superAdmin' : admin ? 'admin' : 'user'}`)}</span>
        <small className="muted">{m.email} · {m.mobile}</small>
      </div>

      {(admin || m.generated > 0) && (
        <details className="member-stats">
          <summary><Trans i18nKey="studio.team.generated" count={m.generated} values={{ inUse: m.inUse }} components={{ b: <b /> }} /></summary>
          {m.batches.length
            ? <ul>{m.batches.map((b) => <li key={b.batch}><span className="mono">{b.batch}</span> {t('studio.team.batchLine', { codes: b.codes, inUse: b.inUse })}</li>)}</ul>
            : <p className="muted small">{t('studio.team.nothingGenerated')}</p>}
        </details>
      )}

      {!m.superAdmin && (
        <div className="member-actions">
          {admin && (
            <label className="switch-row">
              {t('studio.team.canGenerateSwitch')}
              <span className="switch">
                <input type="checkbox" role="switch" checked={m.canGenerate} onChange={(e) => onChange(m, { canGenerate: e.target.checked })}
                  aria-label={t('studio.team.canGenerate', { name: m.name })} />
                <span aria-hidden="true" />
              </span>
            </label>
          )}
          {admin
            ? <button type="button" className="act act--danger" onClick={() => onRemoveAdmin(m)}>{t('studio.team.removeAdmin')}</button>
            : <button type="button" className="act act--lavender" onClick={() => onChange(m, { role: 'admin' })}>{t('studio.team.makeAdmin')}</button>}
          <button type="button" className="act act--danger" onClick={() => onDelete(m)} aria-label={t('studio.team.deleteUserOf', { name: m.name })}>{t('studio.team.deleteUser')}</button>
        </div>
      )}
    </li>
  );
}
