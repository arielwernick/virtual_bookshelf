import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

import { DeleteAccount } from './DeleteAccount';

const account = {
  id: 'user-1',
  username: 'reader',
  email: 'reader@example.com',
  created_at: '2026-10-20T12:00:00Z',
  shelf_count: 1,
  item_count: 7,
};

const fetchMock = vi.fn();
const reply = (body: object) => fetchMock.mockResolvedValueOnce({ json: async () => body });

async function findAccount() {
  render(<DeleteAccount />);
  fireEvent.change(screen.getByLabelText('Account email'), { target: { value: account.email } });
  fireEvent.click(screen.getByRole('button', { name: 'Find account' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Find account' })).toBeEnabled());
}

const deleteButton = () => screen.queryByRole('button', { name: 'Delete account permanently' });
const confirmWith = (value: string) =>
  fireEvent.change(screen.getByLabelText('Type the email again to confirm'), { target: { value } });

describe('DeleteAccount', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    refresh.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the account and keeps delete off until the email matches', async () => {
    reply({ success: true, data: account });
    await findAccount();

    expect(screen.getByText('reader')).toBeInTheDocument();
    expect(screen.getByText(/1 shelf, 7 items/)).toBeInTheDocument();
    expect(deleteButton()).toBeDisabled();
    confirmWith('someone@example.com');
    expect(deleteButton()).toBeDisabled();
    confirmWith('Reader@example.com');
    expect(deleteButton()).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('deletes the account that was looked up', async () => {
    reply({ success: true, data: account });
    await findAccount();
    reply({ success: true, data: { id: 'user-1' } });
    confirmWith(account.email);
    fireEvent.click(deleteButton()!);

    expect(await screen.findByRole('status')).toHaveTextContent('Deleted the account for reader@example.com.');
    const [url, options] = fetchMock.mock.calls[1];
    expect(url).toBe('/api/admin/accounts');
    expect(options.method).toBe('DELETE');
    expect(JSON.parse(options.body)).toEqual({ email: account.email, accountId: 'user-1' });
    expect(refresh).toHaveBeenCalled();
    expect(deleteButton()).not.toBeInTheDocument();
  });

  it('shows why an account was not found', async () => {
    reply({ success: false, error: 'No account uses that email address' });
    await findAccount();

    expect(screen.getByRole('alert')).toHaveTextContent('No account uses that email address');
    expect(deleteButton()).not.toBeInTheDocument();
  });

  it('drops the found account when the email is edited', async () => {
    reply({ success: true, data: account });
    await findAccount();
    fireEvent.change(screen.getByLabelText('Account email'), { target: { value: 'other@example.com' } });

    expect(deleteButton()).not.toBeInTheDocument();
  });
});
