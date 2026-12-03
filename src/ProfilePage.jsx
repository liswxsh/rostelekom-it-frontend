import { formatMoney, formatDate, formatProfilePhone } from './formatters.js';
import './ProfilePage.css';

function ProfilePage({
  hidden, profile, account, activeSubscriptions, suspendedSubscriptions,
  isSubscriptionsLoading, subscriptionsError, notice, onRequestCancel, isCancelingTariff,
}) {
  const fullName = [profile?.lastName, profile?.firstName, profile?.middleName]
    .filter(Boolean)
    .join(' ') || 'Имя пользователя';
  return (
      <main className="dashboard-main profile-page" hidden={hidden}>
        <div className="profile-heading">
          <div>
            <p className="eyebrow">Профиль</p>
            <h1>Личные данные</h1>
            <p>Здесь можно посмотреть данные вашего аккаунта.</p>
          </div>
        </div>

        {notice && <div className="dashboard-alert success-alert" role="status">{notice}</div>}

        <section className="profile-summary">
          <div className="profile-large-avatar" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="8" r="4" />
              <path d="M4.5 20C5.2 15.9 7.7 14 12 14C16.3 14 18.8 15.9 19.5 20" />
            </svg>
          </div>
          <div>
            <p className="profile-summary-label">Пользователь</p>
            <h2>{fullName}</h2>
            <p>{formatProfilePhone(profile?.phone) || 'Номер телефона не указан'}</p>
          </div>
        </section>

        <div className="profile-grid">
          <section className="profile-card">
            <p className="card-label">Тариф</p>
            <div className="profile-tariff-heading">
              <h2>Мои тарифы</h2>
            </div>
            {subscriptionsError ? (
              <p className="profile-muted">{subscriptionsError}</p>
            ) : isSubscriptionsLoading ? (
              <p className="profile-muted">Проверяем подключённые тарифы…</p>
            ) : activeSubscriptions.length > 0 || suspendedSubscriptions.length > 0 ? (
              <div className="profile-tariff-list">
                {activeSubscriptions.map((subscription) => (
                  <div className="profile-tariff-placeholder" key={subscription.id}>
                    <span className="profile-tariff-icon">⌁</span>
                    <div className="profile-tariff-info">
                      <div className="profile-tariff-name">
                        <strong>{subscription.tariffName}</strong>
                        <span className="profile-tariff-status profile-tariff-status-active">Подключён</span>
                      </div>
                      <p>{formatMoney(subscription.price, subscription.currency)} {subscription.billingPeriod === 'MINUTE' ? 'в минуту' : 'в месяц'}{subscription.nextChargeAt ? ` · Следующее списание ${formatDate(subscription.nextChargeAt)}` : ''}</p>
                    </div>
                    <button className="profile-cancel-tariff" type="button" disabled={isCancelingTariff} onClick={() => onRequestCancel(subscription)}>Отменить тариф</button>
                  </div>
                ))}
                {suspendedSubscriptions.map((subscription) => (
                  <div className="profile-tariff-placeholder" key={subscription.id}>
                    <span className="profile-tariff-icon">!</span>
                    <div className="profile-tariff-info">
                      <div className="profile-tariff-name">
                        <strong>{subscription.tariffName}</strong>
                        <span className="profile-tariff-status profile-tariff-status-suspended">Приостановлен</span>
                      </div>
                      <p>Ожидает оплаты · {formatMoney(subscription.price, subscription.currency)} {subscription.billingPeriod === 'MINUTE' ? 'в минуту' : 'в месяц'}</p>
                    </div>
                    <button className="profile-cancel-tariff" type="button" disabled={isCancelingTariff} onClick={() => onRequestCancel(subscription)}>Отменить тариф</button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="profile-tariff-placeholder">
                <span className="profile-tariff-icon">⌁</span>
                <div className="profile-tariff-info">
                  <div className="profile-tariff-name">
                    <strong>Здесь появится ваш тариф</strong>
                    <span className="profile-tariff-status profile-tariff-status-neutral">Не подключён</span>
                  </div>
                  <p>Название, стоимость и дата следующего списания будут отображаться после подключения.</p>
                </div>
              </div>
            )}
          </section>

          <section className="profile-card profile-account-card">
            <p className="card-label">Лицевой счёт</p>
            <h2>{account ? 'Номер лицевого счёта' : 'Счёт не открыт'}</h2>
            {account ? (
              <strong className="profile-account-number">{account.number}</strong>
            ) : <p className="profile-muted">Откройте лицевой счёт на главной странице, чтобы пополнять баланс и пользоваться услугами.</p>}
          </section>
        </div>

        <a className="profile-card profile-coverage-card" href="https://msk.rt.ru/map_mvno" target="_blank" rel="noopener noreferrer">
          <div className="profile-coverage-content">
            <span className="profile-coverage-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" />
                <circle cx="12" cy="9" r="2.5" />
              </svg>
            </span>
            <div>
              <p className="card-label">Мобильная связь</p>
              <h2>Карта покрытия</h2>
              <p>Посмотрите, где доступен мобильный интернет Ростелекома.</p>
            </div>
          </div>
          <span className="profile-coverage-link">
            Открыть карту покрытия
            <span aria-hidden="true">↗</span>
          </span>
        </a>
      </main>

  );
}

export default ProfilePage;
