import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ConfigMissing from '../components/ConfigMissing.jsx';
import Modal from '../components/Modal.jsx';

describe('UI smoke tests', () => {
  it('shows configuration help when Supabase env is missing', () => {
    render(<ConfigMissing />);
    expect(screen.getByText(/not configured yet/i)).toBeInTheDocument();
  });
  it('renders an accessible modal dialog', () => {
    render(<Modal title="Create a group conversation" onClose={() => {}}><p>Body</p></Modal>);
    expect(screen.getByRole('dialog', { name: 'Create a group conversation' })).toBeInTheDocument();
  });
});
