import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
export default function PanelShell({
  modal,
  children,
  onClose,
}: {
  modal: boolean;
  children: ReactNode;
  onClose: () => void;
}) {
  if (!modal) return <aside className="editorpanel">{children}</aside>;
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="modaloverlay" />
        <Dialog.Content
          className="editorpanel sharedialog"
          aria-describedby="share-description"
        >
          <Dialog.Title className="sr-only">Совместный доступ</Dialog.Title>
          <Dialog.Description id="share-description" className="sr-only">
            Управление участниками и приглашениями в документ
          </Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
