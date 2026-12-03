import { useEffect, useRef } from 'react';
import { formatDate, formatMoney } from './formatters.js';
import { BILLING_PERIOD_LABELS, TARIFF_CATEGORY_LABELS } from './tariffData.js';
import './CancelTariffDialog.css';

function CancelTariffDialog({ subscription, tariff, busy, error, onClose, onConfirm }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (subscription && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, [subscription]);

  if (!subscription) return null;

  const suspended = subscription.status === 'SUSPENDED';

  return (
    <dialog
      ref={dialogRef}
      className="cancel-tariff-dialog"
      aria-labelledby="cancel-tariff-title"
      aria-describedby="cancel-tariff-description"
      onClose={onClose}
      onCancel={(event) => { if (busy) event.preventDefault(); }}
    >
      <p className="card-label">Отмена тарифа</p>
      <h2 id="cancel-tariff-title">{subscription.tariffName}</h2>
      <div className="cancel-tariff-details">
        <div><span>Тип связи</span><strong>{TARIFF_CATEGORY_LABELS[subscription.tariffCategory] || subscription.tariffCategory}</strong></div>
        <div><span>Стоимость</span><strong>{formatMoney(subscription.price, subscription.currency)} {BILLING_PERIOD_LABELS[subscription.billingPeriod] || ''}</strong></div>
        {tariff?.speed && <div><span>Пакет</span><strong>{tariff.speed}</strong></div>}
        {!suspended && subscription.nextChargeAt && <div><span>Следующее списание</span><strong>{formatDate(subscription.nextChargeAt)}</strong></div>}
      </div>
      {tariff?.features?.length > 0 && (
        <div className="cancel-tariff-features">
          <strong>Возможности тарифа</strong>
          <ul>{tariff.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        </div>
      )}
      <p id="cancel-tariff-description" className="cancel-tariff-warning">
        {suspended
          ? 'Ожидание оплаты и повторные попытки списания прекратятся. Ранее списанные деньги не возвращаются.'
          : 'Тариф отключится сразу. Новых списаний не будет, ранее списанные деньги не возвращаются.'}
      </p>
      {error && <p className="cancel-tariff-error" role="alert">{error}</p>}
      <p className="cancel-tariff-question">Точно хотите отменить тариф?</p>
      <div className="cancel-tariff-actions">
        <button type="button" onClick={onClose} disabled={busy}>Оставить тариф</button>
        <button type="button" className="cancel-tariff-confirm" onClick={onConfirm} disabled={busy}>
          {busy ? 'Отменяем…' : 'Да, отменить'}
        </button>
      </div>
    </dialog>
  );
}

export default CancelTariffDialog;
