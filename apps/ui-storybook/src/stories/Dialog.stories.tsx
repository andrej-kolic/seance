import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Dialog } from '@repo/ui';

const meta = {
  title: 'Example/Dialog',
  component: Dialog,
  tags: ['autodocs'],
  args: {
    title: 'Send SOL',
    onClose: () => {},
    children: 'The form goes here.',
  },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

// The dialog is open while it is rendered, so the story keeps it behind a
// button, as an app does.
export const Default: Story = {
  render: function Render(args) {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setIsOpen(true)}>
          Open
        </button>
        {isOpen && (
          <Dialog
            {...args}
            onClose={() => {
              args.onClose();
              setIsOpen(false);
            }}
          />
        )}
      </>
    );
  },
};
