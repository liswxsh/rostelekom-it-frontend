import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getJson, requestJson } from '../api.js';
import { parseTariffDetails } from '../tariffDetails.js';
import AdminPage from '../AdminPage.jsx';

vi.mock('../api.js', () => ({ getJson: vi.fn(), requestJson: vi.fn() }));

const tariff = {
  id: 'tariff-1', name: 'Тест', description: 'Пробный тариф', category: 'MOBILE',
  price: 600, currency: 'RUB', billingPeriod: 'MONTH', active: true,
};

describe('админка тарифов', () => {
  beforeEach(() => {
    getJson.mockReset();
    requestJson.mockReset();
    getJson.mockResolvedValue({ content: [tariff], page: { totalPages: 1 } });
    requestJson.mockResolvedValue({});
  });

  it('показывает тарифы всех категорий и создаёт карточку с деталями', async () => {
    const user = userEvent.setup();
    render(<AdminPage onTariffsChanged={vi.fn()} />);
    await screen.findByText('Тест');
    expect(getJson).toHaveBeenCalledWith(expect.not.stringContaining('category='), { auth: true });
    expect(screen.getByLabelText('Тип связи').value).toBe('MOBILE');

    await user.type(screen.getByLabelText('Название'), 'Новый тариф');
    await user.type(screen.getByLabelText('Цена, ₽'), '650');
    await user.type(screen.getByLabelText('Описание'), 'Для ежедневной связи');
    await user.type(screen.getByLabelText('Пакет'), '20 ГБ + 300 минут');
    await user.type(screen.getByLabelText('Возможности — по одной на строке'), '100 SMS\nЗащита от спама');
    await user.selectOptions(screen.getByLabelText('Цвет карточки'), 'orange');

    expect(within(screen.getByLabelText('Предпросмотр тарифа')).getByText('Новый тариф')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Создать тариф' }));
    await waitFor(() => expect(requestJson).toHaveBeenCalled());

    const [path, options] = requestJson.mock.calls[0];
    expect(path).toBe('/api/services/tariffs');
    expect(options).toMatchObject({ method: 'POST', auth: true, body: { category: 'MOBILE', price: 650, billingPeriod: 'MONTH' } });
    expect(parseTariffDetails(options.body.description)).toEqual({
      description: 'Для ежедневной связи', speed: '20 ГБ + 300 минут',
      features: ['100 SMS', 'Защита от спама'], accent: 'orange',
    });
  });

  it('создаёт интернет-тариф в выбранной категории и показывает её в предпросмотре', async () => {
    const user = userEvent.setup();
    render(<AdminPage onTariffsChanged={vi.fn()} />);
    await screen.findByText('Тест');
    await user.selectOptions(screen.getByLabelText('Тип связи'), 'INTERNET');
    await user.type(screen.getByLabelText('Название'), 'Домашний интернет');
    await user.type(screen.getByLabelText('Цена, ₽'), '700');
    await user.type(screen.getByLabelText('Пакет'), '500 Мбит/с');
    await user.type(screen.getByLabelText('Возможности — по одной на строке'), 'Wi-Fi роутер');
    expect(within(screen.getByLabelText('Предпросмотр тарифа')).getByText('Интернет')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Создать тариф' }));
    await waitFor(() => expect(requestJson).toHaveBeenCalledWith('/api/services/tariffs',
      expect.objectContaining({ body: expect.objectContaining({ category: 'INTERNET' }) })));
  });

  it('не создаёт тариф без пакета и возможностей', async () => {
    const user = userEvent.setup();
    render(<AdminPage onTariffsChanged={vi.fn()} />);
    await user.type(screen.getByLabelText('Название'), 'Новый');
    await user.type(screen.getByLabelText('Цена, ₽'), '600');
    await user.click(screen.getByRole('button', { name: 'Создать тариф' }));
    expect(screen.getByText('Укажите пакет тарифа, например 10 ГБ + 200 минут.')).toBeTruthy();
    expect(screen.getByText('Добавьте хотя бы одну возможность тарифа.')).toBeTruthy();
    expect(requestJson).not.toHaveBeenCalled();
  });

  it('архивирует только после подтверждения в своём диалоге', async () => {
    const user = userEvent.setup();
    render(<AdminPage onTariffsChanged={vi.fn()} />);
    await screen.findByText('Тест');
    await user.click(screen.getByRole('button', { name: 'В архив' }));
    const dialog = screen.getByRole('dialog', { name: 'Убрать тариф в архив?' });
    expect(within(dialog).getByText(/Тариф «Тест» исчезнет из каталога/)).toBeTruthy();
    expect(requestJson).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'Отмена' }));
    expect(requestJson).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'В архив' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'В архив' }));
    await waitFor(() => expect(requestJson).toHaveBeenCalledWith('/api/services/tariffs/tariff-1', {
      method: 'DELETE', auth: true,
    }));
  });
});
