import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getJson, requestJson } from '../api.js';
import AdminUsers from '../AdminUsers.jsx';

vi.mock('../api.js', () => ({ getJson: vi.fn(), requestJson: vi.fn() }));

const root = { id: 'root-id', phone: '+79000000000', firstName: 'Ирина', lastName: 'Иванова', roles: ['ADMIN', 'ROOT'] };
const candidate = { id: 'user-id', phone: '+79001234567', firstName: 'Анна', lastName: 'Петрова', roles: ['USER'] };

describe('управление администраторами', () => {
  beforeEach(() => {
    getJson.mockReset();
    requestJson.mockReset();
    getJson.mockImplementation((path) => path.startsWith('/api/admin/admins')
      ? Promise.resolve({ content: [root], page: { totalPages: 1 } })
      : Promise.resolve(candidate));
    requestJson.mockResolvedValue(null);
  });

  it('позволяет ROOT найти пользователя и назначить ему роль', async () => {
    const user = userEvent.setup();
    render(<AdminUsers isRoot />);
    await user.type(screen.getByLabelText('Найти пользователя по телефону'), '89001234567');
    expect(screen.getByLabelText('Найти пользователя по телефону').value).toBe('+7 (900) 123-45-67');
    await user.click(screen.getByRole('button', { name: 'Найти' }));
    await screen.findByText('Петрова Анна');
    expect(getJson).toHaveBeenCalledWith('/api/admin/users/by-phone?phone=%2B79001234567', { auth: true });

    await user.click(screen.getByRole('button', { name: 'Назначить администратором' }));
    await waitFor(() => expect(requestJson).toHaveBeenCalledWith('/api/admin/user-id', { method: 'PUT', auth: true }));
    expect(screen.getByText('Роль администратора выдана: Петрова Анна.')).toBeTruthy();
  });

  it('не показывает управление ролями обычному ADMIN', async () => {
    render(<AdminUsers isRoot={false} />);
    await screen.findByText('Иванова Ирина');
    expect(screen.queryByLabelText('Найти пользователя по телефону')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Снять роль' })).toBeNull();
    expect(requestJson).not.toHaveBeenCalled();
  });

  it('не отправляет поиск с неполным номером', async () => {
    const user = userEvent.setup();
    render(<AdminUsers isRoot />);
    await user.type(screen.getByLabelText('Найти пользователя по телефону'), '900123');
    await user.click(screen.getByRole('button', { name: 'Найти' }));

    expect(screen.getByText('Введите номер полностью: +7 (999) 000-00-00')).toBeTruthy();
    expect(getJson).not.toHaveBeenCalledWith(expect.stringContaining('/users/by-phone'), expect.anything());
  });

  it('не дублирует главного администратора в результате поиска', async () => {
    getJson.mockImplementation((path) => path.startsWith('/api/admin/admins')
      ? Promise.resolve({ content: [{ ...root, firstName: null, lastName: null }], page: { totalPages: 1 } })
      : Promise.resolve({ ...root, firstName: null, lastName: null }));
    const user = userEvent.setup();
    render(<AdminUsers isRoot />);
    await screen.findByText('Главный администратор');
    await user.type(screen.getByLabelText('Найти пользователя по телефону'), root.phone);
    await user.click(screen.getByRole('button', { name: 'Найти' }));

    await waitFor(() => expect(getJson).toHaveBeenCalledWith(
      `/api/admin/users/by-phone?phone=${encodeURIComponent(root.phone)}`, { auth: true },
    ));
    await waitFor(() => expect(document.querySelector('.admin-user-match')).not.toBeNull());
    expect(screen.getAllByText(root.phone)).toHaveLength(1);
    expect(screen.getAllByText('Главный администратор')).toHaveLength(1);
  });
});
