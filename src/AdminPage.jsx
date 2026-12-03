import { useCallback, useEffect, useRef, useState } from 'react';
import { getJson, requestJson } from './api.js';
import { formatMoney } from './formatters.js';
import { mergeTariffData, TARIFF_CATEGORY_LABELS } from './tariffData.js';
import { ACCENT_LABELS, buildTariffDescription } from './tariffDetails.js';
import AdminUsers from './AdminUsers.jsx';
import './AdminPage.css';

const EMPTY_FORM = { name: '', description: '', speed: '', features: '', accent: 'purple', category: 'MOBILE', price: '', billingPeriod: 'MONTH' };
const PERIODS = { MONTH: 'в месяц', MINUTE: 'в минуту' };

function AdminPage({ isRoot = false, onTariffsChanged }) {
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [tariffs, setTariffs] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiveError, setArchiveError] = useState('');
  const archiveDialogRef = useRef(null);

  useEffect(() => {
    if (archiveTarget && archiveDialogRef.current && !archiveDialogRef.current.open) {
      archiveDialogRef.current.showModal();
    }
  }, [archiveTarget]);

  const loadTariffs = useCallback(async (pageNumber) => {
    setLoading(true);
    try {
      const data = await getJson(`/api/services/tariffs/all?page=${pageNumber}&size=50&sort=createdAt,desc`, { auth: true });
      const pages = Math.max(1, data.page?.totalPages || 1);
      if (pageNumber >= pages && pageNumber > 0) {
        setPage(pages - 1);
        return;
      }
      setTariffs(data.content || []);
      setTotalPages(pages);
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Не удалось загрузить тарифы.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => loadTariffs(page), 0);
    return () => window.clearTimeout(timer);
  }, [loadTariffs, page]);

  const changeField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: '' }));
    setError('');
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
  };

  const editTariff = (tariff) => {
    const details = mergeTariffData(tariff);
    setEditingId(tariff.id);
    setForm({
      name: tariff.name,
      description: details.description,
      speed: details.speed,
      features: details.features.join('\n'),
      accent: details.accent,
      category: tariff.category,
      price: String(tariff.price),
      billingPeriod: tariff.billingPeriod,
    });
    setError('');
    setNotice('');
    setFieldErrors({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveTariff = async (event) => {
    event.preventDefault();
    const name = form.name.trim();
    const price = Number(form.price.replace(',', '.'));
    const errors = {};
    if (!name) errors.name = 'Введите название тарифа.';
    if (!form.speed.trim()) errors.speed = 'Укажите пакет тарифа, например 10 ГБ + 200 минут.';
    if (!form.features.trim()) errors.features = 'Добавьте хотя бы одну возможность тарифа.';
    if (!Number.isFinite(price) || price <= 0 || !/^\d+(?:[.,]\d{1,2})?$/.test(form.price)) {
      errors.price = 'Введите цену больше нуля, не более двух знаков после запятой.';
    }
    const description = buildTariffDescription(form);
    if (description.length > 500) errors.description = 'Описание вместе с пакетом и возможностями должно быть не длиннее 500 символов.';
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const body = { name, description, category: form.category, price };
      if (!editingId) body.billingPeriod = form.billingPeriod;
      await requestJson(editingId ? `/api/services/tariffs/${editingId}` : '/api/services/tariffs', {
        method: editingId ? 'PATCH' : 'POST', body, auth: true,
      });
      const savedPage = editingId ? page : 0;
      setNotice(editingId ? 'Тариф обновлён.' : 'Тариф создан.');
      resetForm();
      setPage(savedPage);
      await loadTariffs(savedPage);
      await onTariffsChanged();
    } catch (requestError) {
      setError(requestError.message || 'Не удалось сохранить тариф.');
      setFieldErrors(requestError.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (tariff) => {
    setSaving(true);
    setError('');
    setArchiveError('');
    setNotice('');
    try {
      await requestJson(`/api/services/tariffs/${tariff.id}`, {
        method: tariff.active ? 'DELETE' : 'PATCH',
        ...(!tariff.active && { body: { active: true } }),
        auth: true,
      });
      setNotice(tariff.active ? 'Тариф перемещён в архив.' : 'Тариф снова доступен.');
      if (tariff.active) setArchiveTarget(null);
      await loadTariffs(page);
      await onTariffsChanged();
    } catch (requestError) {
      const message = requestError.message || 'Не удалось изменить тариф.';
      if (tariff.active) setArchiveError(message);
      else setError(message);
    } finally {
      setSaving(false);
    }
  };

  const openArchive = (tariff) => {
    setArchiveError('');
    setArchiveTarget(tariff);
  };

  return (
    <main className="dashboard-main admin-page">
      <p className="eyebrow">Управление</p>
      <h1>Админ-панель</h1>
      <p className="admin-intro">Создавайте и редактируйте тарифы. Изменения сразу появятся в каталоге.</p>

      {error && <p className="admin-message admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-message admin-success" role="status">{notice}</p>}

      <section className="admin-card" aria-labelledby="admin-form-title">
        <div className="admin-section-heading">
          <div><p className="eyebrow">{TARIFF_CATEGORY_LABELS[form.category]}</p><h2 id="admin-form-title">{editingId ? 'Изменить тариф' : 'Новый тариф'}</h2></div>
          {editingId && <button type="button" className="admin-link" onClick={resetForm}>Отменить изменение</button>}
        </div>
        <div className="admin-editor">
        <form className="admin-form" onSubmit={saveTariff}>
          <label>Тип связи
            <select name="category" value={form.category} onChange={changeField}>
              {Object.entries(TARIFF_CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Название
            <input name="name" value={form.name} onChange={changeField} maxLength="100" placeholder="Например, Базовый" required aria-invalid={Boolean(fieldErrors.name)} />
            {fieldErrors.name && <small role="alert">{fieldErrors.name}</small>}
          </label>
          <label>Цена, ₽
            <input name="price" value={form.price} onChange={changeField} inputMode="decimal" placeholder="350,00" required aria-invalid={Boolean(fieldErrors.price)} />
            {fieldErrors.price && <small role="alert">{fieldErrors.price}</small>}
          </label>
          <label>Период оплаты
            <select name="billingPeriod" value={form.billingPeriod} onChange={changeField} disabled={Boolean(editingId)}>
              {Object.entries(PERIODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            {editingId && <small>Период существующего тарифа нельзя изменить через API.</small>}
          </label>
          <label className="admin-form-wide">Описание
            <textarea name="description" value={form.description} onChange={changeField} rows="3" placeholder="Коротко расскажите о тарифе" />
            {fieldErrors.description && <small role="alert">{fieldErrors.description}</small>}
          </label>
          <label className="admin-form-wide">Пакет
            <input name="speed" value={form.speed} onChange={changeField} placeholder="10 ГБ + 200 минут" aria-invalid={Boolean(fieldErrors.speed)} />
            {fieldErrors.speed && <small role="alert">{fieldErrors.speed}</small>}
          </label>
          <label className="admin-form-wide">Возможности — по одной на строке
            <textarea name="features" value={form.features} onChange={changeField} rows="4" placeholder={'200 SMS\nБезлимит внутри сети\nЗащита от спама'} aria-invalid={Boolean(fieldErrors.features)} />
            {fieldErrors.features && <small role="alert">{fieldErrors.features}</small>}
          </label>
          <label>Цвет карточки
            <select name="accent" value={form.accent} onChange={changeField}>
              {Object.entries(ACCENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button className="admin-primary" type="submit" disabled={saving}>{saving ? 'Сохраняем…' : editingId ? 'Сохранить изменения' : 'Создать тариф'}</button>
        </form>
        <div className="admin-preview">
          <p className="eyebrow">Так будет выглядеть в каталоге</p>
          <article className={`tariff-card tariff-${form.accent}`} aria-label="Предпросмотр тарифа">
            <p className="card-label">{TARIFF_CATEGORY_LABELS[form.category]}</p>
            <h2>{form.name.trim() || 'Название тарифа'}</h2>
            <p className="tariff-description">{form.description.trim() || 'Короткое описание тарифа.'}</p>
            <strong className="tariff-speed">{form.speed.trim() || '10 ГБ + 200 минут'}</strong>
            <ul className="tariff-features">
              {form.features.split(/\r?\n/).map((feature) => feature.trim()).filter(Boolean).map((feature, index) => <li key={`${index}-${feature}`}>{feature}</li>)}
            </ul>
            <div className="tariff-price"><strong>{formatMoney(Number(form.price.replace(',', '.')) || 0, 'RUB')}</strong><span>{PERIODS[form.billingPeriod]}</span></div>
            <span className="tariff-button">Подключить</span>
          </article>
        </div>
        </div>
      </section>

      <section className="admin-card" aria-labelledby="admin-list-title">
        <div className="admin-section-heading"><h2 id="admin-list-title">Все тарифы</h2><button className="admin-link" type="button" onClick={() => loadTariffs(page)}>Обновить</button></div>
        {loading ? <p className="admin-muted">Загружаем тарифы…</p> : tariffs.length === 0 ? <p className="admin-muted">Тарифов пока нет.</p> : (
          <div className="admin-tariff-list">
            {tariffs.map((tariff) => (
              <div className="admin-tariff" key={tariff.id}>
                <div><strong>{tariff.name}</strong><p>{TARIFF_CATEGORY_LABELS[tariff.category] || tariff.category} · {formatMoney(tariff.price, tariff.currency)} {PERIODS[tariff.billingPeriod] || tariff.billingPeriod}</p></div>
                <span className={tariff.active ? 'admin-badge active' : 'admin-badge'}>{tariff.active ? 'Активен' : 'В архиве'}</span>
                <div className="admin-tariff-actions">
                  <button type="button" onClick={() => editTariff(tariff)} disabled={saving}>Изменить</button>
                  <button type="button" onClick={() => tariff.active ? openArchive(tariff) : changeStatus(tariff)} disabled={saving}>{tariff.active ? 'В архив' : 'Восстановить'}</button>
                </div>
              </div>
            ))}
          </div>
        )}
        {totalPages > 1 && <div className="admin-pages"><button type="button" onClick={() => setPage((value) => value - 1)} disabled={page === 0 || loading}>Назад</button><span>{page + 1} / {totalPages}</span><button type="button" onClick={() => setPage((value) => value + 1)} disabled={page + 1 >= totalPages || loading}>Далее</button></div>}
      </section>

      {archiveTarget && (
        <dialog
          ref={archiveDialogRef}
          className="admin-archive-dialog"
          aria-labelledby="admin-archive-title"
          aria-describedby="admin-archive-description"
          onClose={() => setArchiveTarget(null)}
          onCancel={(event) => { if (saving) event.preventDefault(); }}
        >
          <div className="admin-archive-icon" aria-hidden="true">↧</div>
          <p className="eyebrow">Подтверждение</p>
          <h2 id="admin-archive-title">Убрать тариф в архив?</h2>
          <p id="admin-archive-description">Тариф «{archiveTarget.name}» исчезнет из каталога. Позже его можно будет восстановить здесь же.</p>
          {archiveError && <p className="admin-message admin-error" role="alert">{archiveError}</p>}
          <div className="admin-archive-actions">
            <button type="button" className="admin-archive-cancel" onClick={() => setArchiveTarget(null)} disabled={saving}>Отмена</button>
            <button type="button" className="admin-archive-confirm" onClick={() => changeStatus(archiveTarget)} disabled={saving}>{saving ? 'Архивируем…' : 'В архив'}</button>
          </div>
        </dialog>
      )}

      <AdminUsers isRoot={isRoot} />
    </main>
  );
}

export default AdminPage;
