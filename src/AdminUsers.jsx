import { useCallback, useEffect, useState } from 'react';
import { getJson, requestJson } from './api.js';
import { formatPhone, isValidPhone, normalizePhone } from './phone.js';

function displayName(user) {
  return [user.lastName, user.firstName, user.middleName].filter(Boolean).join(' ') || user.phone;
}

function UserIdentity({ user }) {
  const name = displayName(user);
  return <div><strong>{name}</strong>{name !== user.phone && <p>{user.phone}</p>}</div>;
}

function AdminUsers({ isRoot }) {
  const [admins, setAdmins] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [foundUser, setFoundUser] = useState(null);
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAdmins = useCallback(async () => {
    try {
      const data = await getJson(`/api/admin/admins?page=${page}&size=20`, { auth: true });
      setAdmins(data.content || []);
      setTotalPages(Math.max(1, data.page?.totalPages || 1));
    } catch (requestError) {
      setError(requestError.message || 'Не удалось загрузить список администраторов.');
    }
  }, [page]);

  useEffect(() => {
    const timer = window.setTimeout(loadAdmins, 0);
    return () => window.clearTimeout(timer);
  }, [loadAdmins]);

  const findUser = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setFoundUser(null);
    setPhoneError('');
    if (!isValidPhone(phone)) {
      setPhoneError('Введите номер полностью: +7 (999) 000-00-00');
      return;
    }
    setBusy(true);
    try {
      const user = await getJson(`/api/admin/users/by-phone?phone=${encodeURIComponent(normalizePhone(phone))}`, { auth: true });
      setFoundUser(user);
    } catch (requestError) {
      setError(requestError.message || 'Не удалось найти пользователя.');
    } finally {
      setBusy(false);
    }
  };

  const changeRole = async (user, grant) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await requestJson(`/api/admin/${user.id}`, { method: grant ? 'PUT' : 'DELETE', auth: true });
      setNotice(grant ? `Роль администратора выдана: ${displayName(user)}.` : `Роль администратора снята: ${displayName(user)}.`);
      if (foundUser?.id === user.id) {
        setFoundUser({ ...user, roles: grant ? [...user.roles, 'ADMIN'] : user.roles.filter((role) => role !== 'ADMIN') });
      }
      setRemovingId(null);
      await loadAdmins();
    } catch (requestError) {
      setError(requestError.message || 'Не удалось изменить роль.');
    } finally {
      setBusy(false);
    }
  };

  const isAdmin = (user) => user.roles?.includes('ADMIN');
  const isProtected = (user) => user.roles?.includes('ROOT');
  const foundInList = foundUser && admins.some((user) => user.id === foundUser.id);

  return (
    <section className="admin-card admin-users" aria-labelledby="admin-users-title">
      <div className="admin-section-heading">
        <h2 id="admin-users-title">Администраторы</h2>
        <button className="admin-link" type="button" onClick={loadAdmins}>Обновить</button>
      </div>
      {isRoot && (
        <form className="admin-user-search" onSubmit={findUser} noValidate>
          <label htmlFor="admin-phone">Найти пользователя по телефону</label>
          <div>
            <input
              id="admin-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) => {
                setPhone(formatPhone(event.target.value));
                setPhoneError('');
                setError('');
                setFoundUser(null);
              }}
              placeholder="+7 (999) 000-00-00"
              pattern="\+7 \([0-9]{3}\) [0-9]{3}-[0-9]{2}-[0-9]{2}"
              maxLength={18}
              aria-invalid={Boolean(phoneError)}
              aria-describedby={phoneError ? 'admin-phone-error' : undefined}
            />
            <button type="submit" disabled={busy}>Найти</button>
          </div>
          {phoneError && <p id="admin-phone-error" className="field-error" role="alert">{phoneError}</p>}
        </form>
      )}
      {error && <p className="admin-message admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-message admin-success" role="status">{notice}</p>}
      {foundUser && !foundInList && (
        <div className="admin-user-row admin-user-found">
          <UserIdentity user={foundUser} />
          <span className={isAdmin(foundUser) ? 'admin-badge active' : 'admin-badge'}>{isProtected(foundUser) ? 'Главный администратор' : isAdmin(foundUser) ? 'Администратор' : 'Пользователь'}</span>
          {isRoot && !isAdmin(foundUser) && <button type="button" onClick={() => changeRole(foundUser, true)} disabled={busy}>Назначить администратором</button>}
        </div>
      )}
      <div className="admin-user-list">
        {admins.length === 0 && <p className="admin-muted">Список администраторов пуст.</p>}
        {admins.map((user) => (
          <div className={`admin-user-row${foundUser?.id === user.id ? ' admin-user-match' : ''}`} key={user.id}>
            <UserIdentity user={user} />
            <span className="admin-badge active">{isProtected(user) ? 'Главный администратор' : 'Администратор'}</span>
            {isRoot && !isProtected(user) && (removingId === user.id
              ? <div className="admin-user-confirm"><span>Снять роль?</span><button type="button" onClick={() => changeRole(user, false)} disabled={busy}>Да</button><button type="button" onClick={() => setRemovingId(null)}>Нет</button></div>
              : <button type="button" onClick={() => setRemovingId(user.id)} disabled={busy}>Снять роль</button>)}
          </div>
        ))}
      </div>
      {totalPages > 1 && <div className="admin-pages"><button type="button" onClick={() => setPage((value) => value - 1)} disabled={page === 0}>Назад</button><span>{page + 1} / {totalPages}</span><button type="button" onClick={() => setPage((value) => value + 1)} disabled={page + 1 >= totalPages}>Далее</button></div>}
    </section>
  );
}

export default AdminUsers;
