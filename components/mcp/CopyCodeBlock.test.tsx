import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CopyCodeBlock } from './CopyCodeBlock';

describe('CopyCodeBlock', () => {
  it('renders the code snippet and copies it on click (#397)', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    render(<CopyCodeBlock code="https://virtualbookshelf.app/api/mcp/mcp" label="MCP server URL" />);

    expect(screen.getByText('https://virtualbookshelf.app/api/mcp/mcp')).toBeInTheDocument();

    const button = screen.getByRole('button', { name: 'Copy MCP server URL' });
    await user.click(button);

    expect(spy).toHaveBeenCalledWith('https://virtualbookshelf.app/api/mcp/mcp');
    expect(screen.getByRole('button', { name: 'Copied MCP server URL' })).toHaveTextContent('Copied!');
  });
});
